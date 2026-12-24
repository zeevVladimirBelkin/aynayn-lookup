import { parse } from "./parser.js";
import { evaluateArithmetic, isGround, reify, unify } from "./interpreter.js";
import { scoreCandidates } from "./weighted.js";
import { readPredicateTypeSignatures, validatePredicateArguments } from "./types.js";
function key(predicate) { return `${predicate.name}/${predicate.args.length}`; }
function termKey(term) { return JSON.stringify(term); }
function collectVariables(goal, output) {
    const visit = (t) => {
        if (t.kind === "variable" && t.name !== "_")
            output.add(t.name);
        else if (t.kind === "compound")
            t.args.forEach(visit);
        else if (t.kind === "list") {
            t.items.forEach(visit);
            if (t.tail)
                visit(t.tail);
        }
    };
    if (goal.kind === "call")
        goal.predicate.args.forEach(visit);
    else if (goal.kind === "not")
        collectVariables(goal.goal, output);
    else if (goal.kind === "unify" || goal.kind === "compare") {
        visit(goal.left);
        visit(goal.right);
    }
    else {
        visit(goal.target);
        const walk = (e) => { if (e.kind === "variable")
            output.add(e.name);
        else if (e.kind === "binary") {
            walk(e.left);
            walk(e.right);
        }
        else if (e.kind === "unary")
            walk(e.operand);
        else if (e.kind === "call")
            e.args.forEach(visit); };
        walk(goal.expression);
    }
}
function dependencies(program) {
    const result = [];
    const visit = (from, goal, negative) => {
        if (goal.kind === "call")
            result.push({ from, to: key(goal.predicate), negative });
        else if (goal.kind === "not")
            visit(from, goal.goal, true);
    };
    for (const clause of program.clauses)
        for (const goal of clause.body)
            visit(key(clause.head), goal, false);
    return result;
}
function computeStrata(program) {
    const edges = dependencies(program), strata = new Map();
    for (const clause of program.clauses)
        strata.set(key(clause.head), 0);
    for (const edge of edges) {
        if (!strata.has(edge.from))
            strata.set(edge.from, 0);
        if (!strata.has(edge.to))
            strata.set(edge.to, 0);
    }
    let changed = false;
    for (let pass = 0; pass <= strata.size; pass++) {
        changed = false;
        for (const edge of edges) {
            const required = (strata.get(edge.to) ?? 0) + (edge.negative ? 1 : 0);
            if ((strata.get(edge.from) ?? 0) < required) {
                strata.set(edge.from, required);
                changed = true;
            }
        }
        if (!changed)
            return strata;
    }
    throw new Error("Program is not stratifiable: negative dependency cycle detected");
}
function numeric(term, s) {
    const value = reify(term, s);
    if (value.kind !== "number")
        throw new Error("Expected a numeric comparison operand");
    return value.value;
}
function atomOrString(term, label) {
    if (term.kind !== "atom" && term.kind !== "string")
        throw new Error(label + " must be an atom or string");
    return term.value;
}
function numberTerm(term, label) {
    if (term.kind !== "number")
        throw new Error(label + " must be numeric");
    return term.value;
}
function boolTerm(term, label) {
    if (term.kind === "atom" && term.value === "true")
        return true;
    if (term.kind === "atom" && term.value === "false")
        return false;
    throw new Error(label + " must be true or false");
}
function provenanceTerm(term) {
    if (term.kind !== "list" || term.tail)
        throw new Error("Evidence provenance must be a proper list of atoms or strings");
    return term.items.map((item) => atomOrString(item, "Provenance item"));
}
function correlationPairsTerm(term) {
    if (term.kind !== "list" || term.tail)
        throw new Error("Evidence pairwise correlations must be a proper list");
    const result = Object.create(null);
    for (const item of term.items) {
        if (item.kind !== "compound" || item.functor !== "correlation" || item.args.length !== 2)
            throw new Error("Pairwise correlation entries must use correlation(EvidenceId, Coefficient)");
        const id = atomOrString(item.args[0], "Pairwise correlation evidence ID"), coefficient = numberTerm(item.args[1], "Pairwise correlation coefficient");
        if (Object.prototype.hasOwnProperty.call(result, id))
            throw new Error("Duplicate pairwise correlation for evidence " + id);
        if (coefficient < -1 || coefficient > 1)
            throw new RangeError("Pairwise correlation coefficient must be in [-1, 1]");
        result[id] = coefficient;
    }
    return result;
}
function mergeProvenance(a, b) {
    return new Set([...a, ...b]);
}
function groundedGoalIdentity(goal, s) {
    const term = (t) => reify(t, s);
    if (goal.kind === "call")
        return JSON.stringify({ kind: "call", name: goal.predicate.name, args: goal.predicate.args.map(term) });
    if (goal.kind === "not")
        return "not:" + groundedGoalIdentity(goal.goal, s);
    if (goal.kind === "unify")
        return JSON.stringify({ kind: "unify", left: term(goal.left), right: term(goal.right) });
    if (goal.kind === "compare")
        return JSON.stringify({ kind: "compare", operator: goal.operator, left: term(goal.left), right: term(goal.right) });
    return JSON.stringify({ kind: "is", target: term(goal.target), expression: goal.expression });
}
export class FixpointEngine {
    program;
    relations = new Map();
    baseFacts = new Map();
    proofs = new Map();
    absenceWatchers = new Map();
    negationRuleDependencies = new Map();
    pendingNegationRules = new Set();
    collectingNegationInvalidations = false;
    indexes = new Map();
    strata;
    maxIterations;
    maxFacts;
    maxProofsPerFact;
    foreignFunctions;
    foreignPredicates;
    foreignPredicateModes;
    headEvaluators;
    predicateTypes;
    rules;
    derivedPredicates;
    hasNegation;
    hasComplexNegation;
    evaluated = false;
    collectingStats = false;
    stats = { iterations: 0, ruleVariants: 0, candidateFactsExamined: 0, newFactsOrProofs: 0, compiledHeadEvaluations: 0 };
    constructor(program, options = {}) {
        this.program = program;
        this.maxIterations = options.maxIterations ?? 1000;
        this.maxFacts = options.maxFacts ?? 100000;
        this.maxProofsPerFact = options.maxProofsPerFact ?? 128;
        this.foreignFunctions = options.foreignFunctions ?? new Map();
        this.foreignPredicates = options.foreignPredicates ?? new Map();
        this.foreignPredicateModes = options.foreignPredicateModes ?? new Map();
        this.headEvaluators = options.headEvaluators ?? new Map();
        this.strata = computeStrata(program);
        this.predicateTypes = readPredicateTypeSignatures(program);
        this.rules = program.clauses.filter((x) => x.body.length > 0);
        this.derivedPredicates = new Set(this.rules.map((rule) => key(rule.head)));
        this.hasNegation = dependencies(program).some((edge) => edge.negative);
        this.hasComplexNegation = program.clauses.some((clause) => clause.body.some((goal) => goal.kind === "not" && goal.goal.kind !== "call"));
        for (const clause of program.clauses)
            if (clause.body.length === 0) {
                const tuple = clause.head.args.map((x) => x), relation = key(clause.head);
                this.rememberBaseFact(relation, tuple);
                this.addFact(tuple, relation, ["input:" + relation + ":" + JSON.stringify(tuple)]);
            }
    }
    applyChanges(changes) {
        for (const fact of [...(changes.insert ?? []), ...(changes.delete ?? [])]) {
            if (!fact.predicate || fact.args.some((term) => !isGround(term, new Map())))
                throw new Error("Fact updates require a predicate name and ground arguments");
            validatePredicateArguments(this.predicateTypes, fact.predicate + "/" + fact.args.length, fact.args);
        }
        let inserted = 0, retracted = 0;
        const insertedFacts = [], removedSources = [];
        for (const fact of changes.delete ?? []) {
            const relation = fact.predicate + "/" + fact.args.length, id = JSON.stringify(fact.args);
            const rows = this.baseFacts.get(relation);
            if (rows?.delete(id)) {
                retracted++;
                removedSources.push("input:" + relation + ":" + id);
                if (rows.size === 0)
                    this.baseFacts.delete(relation);
            }
        }
        for (const fact of changes.insert ?? []) {
            const relation = fact.predicate + "/" + fact.args.length, id = JSON.stringify(fact.args);
            const rows = this.baseFacts.get(relation) ?? new Map();
            if (rows.has(id))
                continue;
            rows.set(id, fact.args);
            this.baseFacts.set(relation, rows);
            inserted++;
            insertedFacts.push(fact);
        }
        if ((inserted > 0 || retracted > 0) && !this.evaluated) {
            this.rebuildFromBaseFacts();
            this.evaluate();
            return { inserted, retracted, recomputed: "full" };
        }
        if ((inserted > 0 || retracted > 0) && this.hasNegation && this.hasComplexNegation) {
            const changed = new Set([...insertedFacts.map((fact) => fact.predicate + "/" + fact.args.length), ...(changes.delete ?? []).map((fact) => fact.predicate + "/" + fact.args.length)]);
            this.rebuildAffectedPredicates(changed);
            return { inserted, retracted, recomputed: "dependency-directed" };
        }
        if ((inserted > 0 || retracted > 0) && this.hasNegation) {
            this.stats = { iterations: 0, ruleVariants: 0, candidateFactsExamined: 0, newFactsOrProofs: 0, compiledHeadEvaluations: 0 };
            this.collectingNegationInvalidations = true;
            try {
                if (removedSources.length)
                    this.retractProvenanceSources(removedSources);
                let delta = new Map();
                for (const fact of insertedFacts) {
                    const relation = fact.predicate + "/" + fact.args.length, id = JSON.stringify(fact.args);
                    if (this.addFact(fact.args, relation, ["input:" + relation + ":" + id])) {
                        const rows = delta.get(relation) ?? new Map();
                        rows.set(id, fact.args);
                        delta.set(relation, rows);
                    }
                }
                let rounds = 0;
                while (delta.size || this.pendingNegationRules.size) {
                    if (++rounds > this.maxIterations)
                        throw new Error("Tuple-directed negation update limit exceeded");
                    if (this.pendingNegationRules.size) {
                        const pending = [...this.pendingNegationRules].sort((a, b) => (this.strata.get(key(this.rules[a].head)) ?? 0) - (this.strata.get(key(this.rules[b].head)) ?? 0) || a - b);
                        this.pendingNegationRules.clear();
                        for (const ruleIndex of pending) {
                            const rule = this.rules[ruleIndex];
                            if (rule) {
                                this.stats.ruleVariants++;
                                this.deriveRule(rule, ruleIndex, undefined, delta);
                            }
                        }
                    }
                    if (delta.size) {
                        const currentDelta = delta;
                        delta = new Map();
                        this.evaluateIncremental(currentDelta);
                    }
                }
            }
            finally {
                this.collectingNegationInvalidations = false;
            }
            return { inserted, retracted, recomputed: "tuple-directed" };
        }
        if (removedSources.length)
            this.retractProvenanceSources(removedSources);
        if (insertedFacts.length) {
            const delta = new Map();
            for (const fact of insertedFacts) {
                const relation = fact.predicate + "/" + fact.args.length, id = JSON.stringify(fact.args);
                if (this.addFact(fact.args, relation, ["input:" + relation + ":" + id])) {
                    const rows = delta.get(relation) ?? new Map();
                    rows.set(id, fact.args);
                    delta.set(relation, rows);
                }
            }
            if (delta.size)
                this.evaluateIncremental(delta);
        }
        if (!this.evaluated)
            this.evaluate();
        return { inserted, retracted, recomputed: "incremental" };
    }
    untrackAbsenceProof(predicate, tupleId, proofId, provenance) {
        const referenceId = JSON.stringify([predicate, tupleId, proofId]);
        for (const source of provenance) {
            if (!source.startsWith("absence:"))
                continue;
            const watchers = this.absenceWatchers.get(source);
            watchers?.delete(referenceId);
            if (watchers?.size === 0)
                this.absenceWatchers.delete(source);
        }
    }
    removeProofSupport(predicate, tupleId, proofId) {
        const facts = this.proofs.get(predicate), supports = facts?.get(tupleId), provenance = supports?.get(proofId);
        if (!facts || !supports || !provenance)
            return;
        this.untrackAbsenceProof(predicate, tupleId, proofId, provenance);
        supports.delete(proofId);
        if (supports.size === 0) {
            facts.delete(tupleId);
            this.removeRelationTuple(predicate, tupleId);
        }
        if (facts.size === 0)
            this.proofs.delete(predicate);
    }
    invalidateAbsence(token) {
        const references = [...(this.absenceWatchers.get(token)?.values() ?? [])];
        for (const reference of references)
            this.removeProofSupport(reference.predicate, reference.tupleId, reference.proofId);
    }
    retractProvenanceSources(sources) {
        const removed = new Set(sources);
        for (const [predicate, facts] of [...this.proofs]) {
            for (const [tupleId, supports] of [...facts]) {
                for (const [proofId, provenance] of [...supports])
                    if (provenance.some((source) => removed.has(source)))
                        this.removeProofSupport(predicate, tupleId, proofId);
            }
        }
        this.stats = { iterations: 0, ruleVariants: 0, candidateFactsExamined: 0, newFactsOrProofs: 0, compiledHeadEvaluations: 0 };
    }
    removeRelationTuple(predicate, tupleId) {
        const rows = this.relations.get(predicate), tuple = rows?.get(tupleId);
        if (!rows || !tuple)
            return;
        rows.delete(tupleId);
        if (this.collectingNegationInvalidations && this.hasNegation) {
            const separator = predicate.lastIndexOf("/"), goal = { kind: "call", predicate: { name: predicate.slice(0, separator), args: tuple } };
            const token = "absence:" + groundedGoalIdentity(goal, new Map());
            for (const ruleIndex of this.negationRuleDependencies.get(token) ?? [])
                this.pendingNegationRules.add(ruleIndex);
        }
        const relationIndexes = this.indexes.get(predicate);
        tuple.forEach((term, position) => {
            const positionIndex = relationIndexes?.get(position), ids = positionIndex?.get(termKey(term));
            ids?.delete(tupleId);
            if (ids?.size === 0)
                positionIndex?.delete(termKey(term));
            if (positionIndex?.size === 0)
                relationIndexes?.delete(position);
        });
        if (rows.size === 0)
            this.relations.delete(predicate);
        if (relationIndexes?.size === 0)
            this.indexes.delete(predicate);
    }
    rememberBaseFact(relation, tuple) {
        const rows = this.baseFacts.get(relation) ?? new Map();
        rows.set(JSON.stringify(tuple), tuple);
        this.baseFacts.set(relation, rows);
    }
    rebuildFromBaseFacts() {
        this.relations.clear();
        this.proofs.clear();
        this.absenceWatchers.clear();
        this.negationRuleDependencies.clear();
        this.pendingNegationRules.clear();
        this.indexes.clear();
        this.evaluated = false;
        for (const [relation, rows] of this.baseFacts) {
            for (const [id, tuple] of rows)
                this.addFact(tuple, relation, ["input:" + relation + ":" + id]);
        }
    }
    rebuildAffectedPredicates(changed) {
        const reverse = new Map();
        for (const edge of dependencies(this.program)) {
            const dependents = reverse.get(edge.to) ?? new Set();
            dependents.add(edge.from);
            reverse.set(edge.to, dependents);
        }
        const affected = new Set(changed), pending = [...changed];
        while (pending.length) {
            const dependency = pending.pop();
            for (const dependent of reverse.get(dependency) ?? [])
                if (!affected.has(dependent)) {
                    affected.add(dependent);
                    pending.push(dependent);
                }
        }
        for (const predicate of changed) {
            if (this.derivedPredicates.has(predicate))
                continue;
            for (const tupleId of [...(this.relations.get(predicate)?.keys() ?? [])])
                this.removeRelationTuple(predicate, tupleId);
            for (const [tupleId, supports] of [...(this.proofs.get(predicate) ?? [])])
                for (const [proofId, provenance] of [...supports])
                    this.untrackAbsenceProof(predicate, tupleId, proofId, provenance);
            this.proofs.delete(predicate);
            for (const [id, tuple] of this.baseFacts.get(predicate) ?? [])
                this.addFact(tuple, predicate, ["input:" + predicate + ":" + id]);
        }
        const affectedDerived = new Set([...affected].filter((predicate) => this.derivedPredicates.has(predicate)));
        if (!affectedDerived.size) {
            this.evaluated = true;
            return;
        }
        for (const predicate of affectedDerived) {
            for (const tupleId of [...(this.relations.get(predicate)?.keys() ?? [])])
                this.removeRelationTuple(predicate, tupleId);
            for (const [tupleId, supports] of [...(this.proofs.get(predicate) ?? [])])
                for (const [proofId, provenance] of [...supports])
                    this.untrackAbsenceProof(predicate, tupleId, proofId, provenance);
            this.proofs.delete(predicate);
            for (const [id, tuple] of this.baseFacts.get(predicate) ?? [])
                this.addFact(tuple, predicate, ["input:" + predicate + ":" + id]);
        }
        this.stats = { iterations: 0, ruleVariants: 0, candidateFactsExamined: 0, newFactsOrProofs: 0, compiledHeadEvaluations: 0 };
        this.collectingStats = true;
        const maxStratum = Math.max(0, ...this.strata.values());
        for (let stratum = 0; stratum <= maxStratum; stratum++) {
            const rules = this.rules.map((rule, index) => ({ rule, index })).filter(({ rule }) => affectedDerived.has(key(rule.head)) && (this.strata.get(key(rule.head)) ?? 0) === stratum);
            const recursiveIndexes = (rule) => rule.body.flatMap((goal, index) => goal.kind === "call" && affectedDerived.has(key(goal.predicate)) && (this.strata.get(key(goal.predicate)) ?? 0) === stratum ? [index] : []);
            for (const { rule, index } of rules)
                if (recursiveIndexes(rule).length === 0) {
                    this.stats.ruleVariants++;
                    this.deriveRule(rule, index, undefined, undefined);
                }
            let delta = this.snapshotAffectedStratum(stratum, affectedDerived), iteration = 0;
            while (delta.size) {
                if (++iteration > this.maxIterations)
                    throw new Error("Dependency-directed fixpoint iteration limit exceeded in stratum " + stratum);
                this.stats.iterations++;
                const old = this.withoutDelta(this.snapshotAffectedStratum(stratum, affectedDerived), delta);
                const nextDelta = new Map();
                for (const { rule, index } of rules) {
                    const recursive = recursiveIndexes(rule);
                    for (const selectedIndex of recursive) {
                        const overrides = this.buildDeltaOverrides(rule, recursive, selectedIndex, old, delta);
                        this.stats.ruleVariants++;
                        this.deriveRule(rule, index, overrides, nextDelta);
                    }
                }
                delta = nextDelta;
            }
        }
        this.collectingStats = false;
        this.evaluated = true;
    }
    snapshotAffectedStratum(stratum, affected) {
        const snapshot = new Map();
        for (const predicate of affected) {
            if ((this.strata.get(predicate) ?? 0) !== stratum)
                continue;
            const rows = this.relations.get(predicate);
            if (rows)
                snapshot.set(predicate, new Map(rows));
        }
        return snapshot;
    }
    snapshotDeltaRelations(delta) {
        const current = new Map();
        for (const predicate of delta.keys())
            current.set(predicate, new Map(this.relations.get(predicate) ?? []));
        return current;
    }
    evaluateIncremental(initialDelta) {
        this.stats = { iterations: 0, ruleVariants: 0, candidateFactsExamined: 0, newFactsOrProofs: 0, compiledHeadEvaluations: 0 };
        this.collectingStats = true;
        const maxStratum = Math.max(0, ...this.strata.values());
        for (let stratum = 0; stratum <= maxStratum; stratum++) {
            let delta = new Map([...initialDelta].filter(([predicate]) => (this.strata.get(predicate) ?? 0) === stratum));
            let iteration = 0;
            while (delta.size > 0) {
                if (++iteration > this.maxIterations)
                    throw new Error("Incremental fixpoint iteration limit exceeded in stratum " + stratum);
                this.stats.iterations++;
                const old = this.withoutDelta(this.snapshotDeltaRelations(delta), delta);
                const nextDelta = new Map();
                for (const [ruleIndex, rule] of this.rules.entries()) {
                    if ((this.strata.get(key(rule.head)) ?? 0) !== stratum)
                        continue;
                    const changedIndexes = [];
                    rule.body.forEach((goal, index) => {
                        if (goal.kind === "call" && delta.has(key(goal.predicate)))
                            changedIndexes.push(index);
                    });
                    for (const selectedIndex of changedIndexes) {
                        const overrides = this.buildDeltaOverrides(rule, changedIndexes, selectedIndex, old, delta);
                        this.stats.ruleVariants++;
                        this.deriveRule(rule, ruleIndex, overrides, nextDelta);
                    }
                }
                delta = nextDelta;
            }
        }
        this.collectingStats = false;
    }
    get lastEvaluationStats() { return { ...this.stats }; }
    evaluate() {
        if (!this.evaluated) {
            this.stats = { iterations: 0, ruleVariants: 0, candidateFactsExamined: 0, newFactsOrProofs: 0, compiledHeadEvaluations: 0 };
            this.collectingStats = true;
            const maxStratum = Math.max(0, ...this.strata.values());
            for (let stratum = 0; stratum <= maxStratum; stratum++) {
                let delta = this.snapshotStratum(stratum);
                for (const [ruleIndex, rule] of this.rules.entries()) {
                    if ((this.strata.get(key(rule.head)) ?? 0) !== stratum)
                        continue;
                    const recursive = this.sameStratumCalls(rule.body, stratum);
                    if (recursive.length)
                        continue;
                    this.stats.ruleVariants++;
                    this.deriveRule(rule, ruleIndex, undefined, undefined);
                }
                delta = this.snapshotStratum(stratum);
                let iteration = 0;
                while (delta.size > 0) {
                    if (++iteration > this.maxIterations)
                        throw new Error("Fixpoint iteration limit exceeded in stratum " + stratum);
                    this.stats.iterations++;
                    const old = this.withoutDelta(this.snapshotStratum(stratum), delta);
                    const nextDelta = new Map();
                    for (const [ruleIndex, rule] of this.rules.entries()) {
                        if ((this.strata.get(key(rule.head)) ?? 0) !== stratum)
                            continue;
                        const recursive = this.sameStratumCalls(rule.body, stratum);
                        for (const selectedIndex of recursive) {
                            const overrides = this.buildDeltaOverrides(rule, recursive, selectedIndex, old, delta);
                            this.stats.ruleVariants++;
                            this.deriveRule(rule, ruleIndex, overrides, nextDelta);
                        }
                    }
                    delta = nextDelta;
                }
            }
            this.evaluated = true;
            this.collectingStats = false;
        }
        return new Map([...this.relations].map(([k, rows]) => [k, [...rows.values()]]));
    }
    sameStratumCalls(goals, stratum) {
        const indexes = [];
        goals.forEach((goal, index) => {
            if (goal.kind === "call" && this.derivedPredicates.has(key(goal.predicate)) && (this.strata.get(key(goal.predicate)) ?? 0) === stratum)
                indexes.push(index);
        });
        return indexes;
    }
    snapshotStratum(stratum) {
        const snapshot = new Map();
        for (const [predicate, rows] of this.relations) {
            if (!this.derivedPredicates.has(predicate) || (this.strata.get(predicate) ?? 0) !== stratum)
                continue;
            snapshot.set(predicate, new Map(rows));
        }
        return snapshot;
    }
    withoutDelta(current, delta) {
        const old = new Map();
        for (const [predicate, rows] of current) {
            const previous = new Map(rows);
            for (const id of delta.get(predicate)?.keys() ?? [])
                previous.delete(id);
            old.set(predicate, previous);
        }
        return old;
    }
    buildDeltaOverrides(rule, recursiveIndexes, selectedIndex, old, delta) {
        const overrides = new Map();
        for (const index of recursiveIndexes) {
            const goal = rule.body[index];
            if (goal.kind !== "call")
                continue;
            const predicate = key(goal.predicate);
            if (index < selectedIndex)
                overrides.set(goal, old.get(predicate) ?? new Map());
            else if (index === selectedIndex)
                overrides.set(goal, delta.get(predicate) ?? new Map());
            else
                overrides.set(goal, this.relations.get(predicate) ?? new Map());
        }
        return overrides;
    }
    deriveRule(rule, ruleIndex, overrides, deltaTarget) {
        for (const proof of this.solveProofGoals(rule.body, { substitution: new Map(), provenance: new Set() }, 0, overrides, undefined, ruleIndex)) {
            const evaluator = this.headEvaluators.get(ruleIndex);
            const tuple = evaluator
                ? (this.stats.compiledHeadEvaluations++, evaluator(proof.substitution, reify))
                : rule.head.args.map((x) => reify(x, proof.substitution));
            if (tuple.some((x) => !isGround(x, new Map())))
                throw new Error("Rule " + key(rule.head) + " produced a non-ground head tuple");
            if (this.addFact(tuple, key(rule.head), [...proof.provenance])) {
                this.stats.newFactsOrProofs++;
                if (deltaTarget) {
                    const predicate = key(rule.head), id = JSON.stringify(tuple);
                    const rows = deltaTarget.get(predicate) ?? new Map();
                    rows.set(id, tuple);
                    deltaTarget.set(predicate, rows);
                }
            }
        }
    }
    query(goalSource) {
        const results = this.queryWithProvenance(goalSource), seen = new Set(), unique = [];
        for (const result of results) {
            const id = JSON.stringify(result.bindings);
            if (!seen.has(id)) {
                seen.add(id);
                unique.push({ bindings: result.bindings });
            }
        }
        return unique;
    }
    queryWithProvenance(goalSource) {
        this.evaluate();
        const goals = parse(`query_result :- ${goalSource}.`).clauses[0].body;
        const variables = new Set();
        for (const goal of goals)
            collectVariables(goal, variables);
        const results = [], seen = new Set();
        for (const proof of this.solveProofGoals(goals, { substitution: new Map(), provenance: new Set() }, 0)) {
            const bindings = {};
            for (const name of variables) {
                const value = reify({ kind: "variable", name }, proof.substitution);
                if (value.kind !== "variable" || value.name !== name)
                    bindings[name] = value;
            }
            const provenance = [...proof.provenance].sort();
            const id = JSON.stringify({ bindings, provenance });
            if (!seen.has(id)) {
                seen.add(id);
                results.push({ bindings, provenance });
            }
        }
        return results;
    }
    rankCandidates(options) {
        this.evaluate();
        const candidates = this.relations.get(options.candidates), evidenceRows = this.relations.get(options.evidence);
        if (!candidates)
            throw new Error("Candidate relation " + options.candidates + " was not found");
        if (!evidenceRows)
            throw new Error("Evidence relation " + options.evidence + " was not found");
        const candidateTerms = new Map();
        for (const tuple of candidates.values()) {
            if (tuple.length !== 1)
                throw new Error("Candidate relation " + options.candidates + " must have arity 1");
            candidateTerms.set(termKey(tuple[0]), tuple[0]);
        }
        const evidenceByCandidate = new Map();
        for (const [tupleId, tuple] of evidenceRows) {
            if (tuple.length !== 7 && tuple.length !== 8 && tuple.length !== 9 && tuple.length !== 10)
                throw new Error("Evidence relation " + options.evidence + " must have arity 7, 8, 9 or 10: candidate, id, feature, weight, value, reliability, provenance, optional correlation group, coefficient and pairwise correlations");
            const candidateId = termKey(tuple[0]);
            if (!candidateTerms.has(candidateId))
                throw new Error("Evidence references unknown candidate " + candidateId);
            const explicit = provenanceTerm(tuple[6]);
            const derivations = this.proofs.get(options.evidence)?.get(tupleId);
            const supports = derivations?.size ? [...derivations.values()] : [[]];
            supports.sort((a, b) => {
                const left = JSON.stringify(a), right = JSON.stringify(b);
                return a.length - b.length || (left < right ? -1 : left > right ? 1 : 0);
            });
            const support = supports[0] ?? [];
            const provenance = [...new Set([...explicit, ...support])];
            const baseId = atomOrString(tuple[1], "Evidence ID");
            const group = tuple.length >= 8 ? atomOrString(tuple[7], "Evidence correlation group") : undefined;
            const correlation = tuple.length >= 9 ? numberTerm(tuple[8], "Evidence correlation coefficient") : undefined;
            const correlations = tuple.length === 10 ? correlationPairsTerm(tuple[9]) : undefined;
            const list = evidenceByCandidate.get(candidateId) ?? [];
            list.push({
                id: baseId,
                feature: atomOrString(tuple[2], "Evidence feature"),
                weight: numberTerm(tuple[3], "Evidence weight"),
                value: numberTerm(tuple[4], "Evidence value"),
                reliability: numberTerm(tuple[5], "Evidence reliability"),
                provenance,
                ...(group ? { correlationGroup: group } : {}),
                ...(correlation !== undefined ? { correlation } : {}),
                ...(correlations !== undefined ? { correlations } : {})
            });
            evidenceByCandidate.set(candidateId, list);
        }
        const priors = new Map();
        if (options.prior)
            for (const tuple of this.relations.get(options.prior)?.values() ?? []) {
                if (tuple.length !== 2)
                    throw new Error("Prior relation " + options.prior + " must have arity 2");
                const id = termKey(tuple[0]);
                if (!candidateTerms.has(id))
                    throw new Error("Prior references unknown candidate " + id);
                if (priors.has(id))
                    throw new Error("Multiple priors supplied for candidate " + id);
                priors.set(id, numberTerm(tuple[1], "Candidate prior"));
            }
        const allowed = new Map();
        if (options.allowed)
            for (const tuple of this.relations.get(options.allowed)?.values() ?? []) {
                if (tuple.length !== 2)
                    throw new Error("Allowed relation " + options.allowed + " must have arity 2");
                const id = termKey(tuple[0]);
                if (!candidateTerms.has(id))
                    throw new Error("Constraint references unknown candidate " + id);
                allowed.set(id, boolTerm(tuple[1], "Candidate constraint"));
            }
        const inputs = [...candidateTerms].map(([id]) => ({
            candidate: id, ...(priors.has(id) ? { prior: priors.get(id) } : {}),
            ...(allowed.has(id) ? { allowed: allowed.get(id) } : {}), evidence: evidenceByCandidate.get(id) ?? []
        }));
        return scoreCandidates(inputs).map((score) => ({ ...score, term: candidateTerms.get(score.candidate) }));
    }
    addFact(tuple, predicateKey, provenance) {
        if (tuple.some((term) => !isGround(term, new Map())))
            throw new Error("Facts and derived relation tuples must be ground");
        validatePredicateArguments(this.predicateTypes, predicateKey, tuple);
        const id = JSON.stringify(tuple);
        const rows = this.relations.get(predicateKey) ?? new Map();
        const tupleAdded = !rows.has(id);
        if (tupleAdded) {
            let total = 0;
            for (const relation of this.relations.values())
                total += relation.size;
            if (total >= this.maxFacts)
                throw new Error("Maximum derived fact count exceeded");
            rows.set(id, tuple);
            this.relations.set(predicateKey, rows);
            const relationIndexes = this.indexes.get(predicateKey) ?? new Map();
            tuple.forEach((term, position) => {
                const positionIndex = relationIndexes.get(position) ?? new Map();
                const valueKey = termKey(term), ids = positionIndex.get(valueKey) ?? new Set();
                ids.add(id);
                positionIndex.set(valueKey, ids);
                relationIndexes.set(position, positionIndex);
            });
            this.indexes.set(predicateKey, relationIndexes);
        }
        const relationProofs = this.proofs.get(predicateKey) ?? new Map();
        const factProofs = relationProofs.get(id) ?? new Map();
        if (tupleAdded) {
            const separator = predicateKey.lastIndexOf("/");
            const goal = { kind: "call", predicate: { name: predicateKey.slice(0, separator), args: tuple } };
            this.invalidateAbsence("absence:" + groundedGoalIdentity(goal, new Map()));
        }
        const normalized = [...new Set(provenance)].sort(), proofId = JSON.stringify(normalized);
        if (factProofs.has(proofId))
            return tupleAdded;
        if (factProofs.size >= this.maxProofsPerFact)
            throw new Error("Maximum proof count per fact exceeded for " + predicateKey);
        factProofs.set(proofId, normalized);
        relationProofs.set(id, factProofs);
        this.proofs.set(predicateKey, relationProofs);
        const referenceId = JSON.stringify([predicateKey, id, proofId]);
        for (const source of normalized)
            if (source.startsWith("absence:")) {
                const watchers = this.absenceWatchers.get(source) ?? new Map();
                watchers.set(referenceId, { predicate: predicateKey, tupleId: id, proofId });
                this.absenceWatchers.set(source, watchers);
            }
        return true;
    }
    estimateCall(predicate, substitution, sourceRows) {
        if (sourceRows) {
            let count = 0;
            for (const tuple of sourceRows.values()) {
                let matches = true;
                for (let position = 0; position < predicate.args.length; position++) {
                    const value = reify(predicate.args[position], substitution);
                    if (isGround(value, new Map()) && termKey(value) !== termKey(tuple[position])) {
                        matches = false;
                        break;
                    }
                }
                if (matches)
                    count++;
            }
            return count;
        }
        const relation = this.relations.get(key(predicate));
        if (!relation)
            return 0;
        let smallest;
        const relationIndexes = this.indexes.get(key(predicate));
        predicate.args.forEach((arg, position) => {
            const value = reify(arg, substitution);
            if (!isGround(value, new Map()))
                return;
            const ids = relationIndexes?.get(position)?.get(termKey(value));
            const size = ids?.size ?? 0;
            if (smallest === undefined || size < smallest)
                smallest = size;
        });
        return smallest ?? relation.size;
    }
    *candidateTuples(predicateKey, args, substitution, sourceRows) {
        if (sourceRows) {
            for (const tuple of sourceRows.values()) {
                if (this.collectingStats)
                    this.stats.candidateFactsExamined++;
                let matches = true;
                for (let position = 0; position < args.length; position++) {
                    const value = reify(args[position], substitution);
                    if (isGround(value, new Map()) && termKey(value) !== termKey(tuple[position])) {
                        matches = false;
                        break;
                    }
                }
                if (matches)
                    yield tuple;
            }
            return;
        }
        const relation = this.relations.get(predicateKey);
        if (!relation)
            return;
        const relationIndexes = this.indexes.get(predicateKey);
        let selected;
        args.forEach((arg, position) => {
            const value = reify(arg, substitution);
            if (!isGround(value, new Map()))
                return;
            const ids = relationIndexes?.get(position)?.get(termKey(value)) ?? new Set();
            if (selected === undefined || ids.size < selected.size)
                selected = ids;
        });
        const ids = selected ?? relation.keys();
        if (this.collectingStats)
            this.stats.candidateFactsExamined += selected?.size ?? relation.size;
        for (const id of ids) {
            const tuple = relation.get(id);
            if (tuple)
                yield tuple;
        }
    }
    explainQueryPlan(goalSource) {
        this.evaluate();
        const goals = parse("query_result :- " + goalSource + ".").clauses[0].body;
        const planned = [...goals];
        let start = 0;
        while (start < planned.length) {
            if (planned[start].kind !== "call" || ["member/2", "true/0", "fail/0"].includes(key(planned[start].predicate)) || this.foreignPredicates.has(key(planned[start].predicate))) {
                start++;
                continue;
            }
            let end = start;
            while (end < planned.length && planned[end].kind === "call" && !["member/2", "true/0", "fail/0"].includes(key(planned[end].predicate)))
                end++;
            const segment = planned.slice(start, end);
            segment.sort((a, b) => this.estimateCall(a.predicate, new Map()) - this.estimateCall(b.predicate, new Map()));
            planned.splice(start, segment.length, ...segment);
            start = end;
        }
        return planned.map((goal) => goal.kind === "call" ? key(goal.predicate) : goal.kind);
    }
    *solveProofGoals(goals, state, depth, relationOverrides, remainingMask, ruleIndex) {
        if (depth > 512)
            throw new Error("Maximum query goal depth exceeded");
        const useMask = goals.length <= 30;
        const activeMask = useMask ? (remainingMask ?? ((1 << goals.length) - 1)) : 0;
        if (useMask ? activeMask === 0 : goals.length === 0) {
            yield state;
            return;
        }
        let goalIndex = 0;
        if (useMask)
            while ((activeMask & (1 << goalIndex)) === 0)
                goalIndex++;
        if (goals[goalIndex].kind === "call" && !["member/2", "true/0", "fail/0"].includes(key(goals[goalIndex].predicate)) && !this.foreignPredicates.has(key(goals[goalIndex].predicate))) {
            const first = goals[goalIndex];
            let best = this.estimateCall(first.predicate, state.substitution, relationOverrides?.get(first)), bestIsDelta = Boolean(relationOverrides?.has(first));
            for (let i = goalIndex + 1; i < goals.length; i++) {
                if (useMask && (activeMask & (1 << i)) === 0)
                    continue;
                const candidate = goals[i];
                if (candidate.kind !== "call" || ["member/2", "true/0", "fail/0"].includes(key(candidate.predicate)) || this.foreignPredicates.has(key(candidate.predicate)))
                    break;
                const isDelta = Boolean(relationOverrides?.has(candidate));
                const estimate = this.estimateCall(candidate.predicate, state.substitution, relationOverrides?.get(candidate));
                if (estimate < best || (estimate === best && isDelta && !bestIsDelta)) {
                    best = estimate;
                    bestIsDelta = isDelta;
                    goalIndex = i;
                }
            }
        }
        const goal = goals[goalIndex];
        if (!goal)
            return;
        const nextMask = useMask ? activeMask & ~(1 << goalIndex) : 0;
        const rest = useMask ? goals : [...goals.slice(0, goalIndex), ...goals.slice(goalIndex + 1)];
        const continueWith = (next) => useMask ? this.solveProofGoals(goals, next, depth, relationOverrides, nextMask, ruleIndex) : this.solveProofGoals(rest, next, depth, relationOverrides, undefined, ruleIndex);
        if (goal.kind === "unify") {
            const next = unify(goal.left, goal.right, state.substitution);
            if (next)
                yield* continueWith({ ...state, substitution: next });
            return;
        }
        if (goal.kind === "is") {
            const value = evaluateArithmetic(goal.expression, state.substitution, this.foreignFunctions);
            const next = unify(goal.target, { kind: "number", value }, state.substitution);
            if (next)
                yield* continueWith({ ...state, substitution: next });
            return;
        }
        if (goal.kind === "compare") {
            const a = reify(goal.left, state.substitution), b = reify(goal.right, state.substitution);
            if (goal.operator === "=") {
                const next = unify(a, b, state.substitution);
                if (next)
                    yield* continueWith({ ...state, substitution: next });
                return;
            }
            if (goal.operator === "\\=") {
                if (!unify(a, b, state.substitution))
                    yield* continueWith(state);
                return;
            }
            if (!isGround(a, state.substitution) || !isGround(b, state.substitution))
                throw new Error("Comparison operands must be ground");
            const x = numeric(a, state.substitution), y = numeric(b, state.substitution);
            const ok = goal.operator === "<" ? x < y : goal.operator === "=<" ? x <= y : goal.operator === ">" ? x > y : x >= y;
            if (ok)
                yield* continueWith(state);
            return;
        }
        if (goal.kind === "not") {
            const vars = new Set();
            collectVariables(goal.goal, vars);
            for (const name of vars)
                if (!isGround({ kind: "variable", name }, state.substitution))
                    throw new Error("Negation requires all variables to be ground");
            if (ruleIndex !== undefined && goal.goal.kind === "call") {
                const token = "absence:" + groundedGoalIdentity(goal.goal, state.substitution), rules = this.negationRuleDependencies.get(token) ?? new Set();
                rules.add(ruleIndex);
                this.negationRuleDependencies.set(token, rules);
            }
            const found = this.solveProofGoals([goal.goal], { substitution: new Map(state.substitution), provenance: new Set() }, depth + 1)[Symbol.iterator]().next();
            if (found.done) {
                const absence = "absence:" + groundedGoalIdentity(goal.goal, state.substitution);
                yield* continueWith({ ...state, provenance: mergeProvenance(state.provenance, new Set([absence])) });
            }
            return;
        }
        const predicate = goal.predicate, k = key(predicate);
        if (k === "true/0") {
            yield* continueWith(state);
            return;
        }
        if (k === "fail/0")
            return;
        const foreignPredicate = this.foreignPredicates.get(k);
        if (foreignPredicate) {
            const resolvedArgs = predicate.args.map((arg) => reify(arg, state.substitution));
            const modes = this.foreignPredicateModes.get(k) ?? [];
            for (let index = 0; index < modes.length; index++)
                if ((modes[index] === "in" || modes[index] === "inout") && !isGround(resolvedArgs[index], new Map()))
                    throw new Error("Foreign predicate " + k + " requires argument " + (index + 1) + " to be ground (" + modes[index] + ")");
            for (const row of foreignPredicate(resolvedArgs)) {
                if (row.length !== predicate.args.length)
                    throw new Error("Foreign predicate " + k + " returned an incorrect tuple arity");
                validatePredicateArguments(this.predicateTypes, k, row);
                let next = new Map(state.substitution);
                for (let index = 0; index < predicate.args.length && next; index++)
                    next = unify(predicate.args[index], row[index], next);
                if (next) {
                    const source = "ffi:" + k + ":" + JSON.stringify(row);
                    yield* continueWith({ ...state, substitution: next, provenance: mergeProvenance(state.provenance, new Set([source])) });
                }
            }
            return;
        }
        const projectedArgs = predicate.args.map((arg) => reify(arg, state.substitution));
        if (k === "member/2") {
            const list = projectedArgs[1];
            if (list.kind !== "list")
                throw new Error("member/2 expects a list");
            for (const item of list.items) {
                const next = unify(projectedArgs[0], item, state.substitution);
                if (next)
                    yield* continueWith({ ...state, substitution: next });
            }
            return;
        }
        for (const tuple of this.candidateTuples(k, projectedArgs, state.substitution, relationOverrides?.get(goal))) {
            let next = new Map(state.substitution);
            for (let i = 0; i < projectedArgs.length && next; i++)
                next = unify(projectedArgs[i], tuple[i], next);
            if (!next)
                continue;
            const tupleId = JSON.stringify(tuple), supports = this.proofs.get(k)?.get(tupleId);
            for (const support of supports?.values() ?? [[]]) {
                yield* continueWith({ ...state, substitution: next, provenance: mergeProvenance(state.provenance, new Set(support)) });
            }
        }
    }
}
export function evaluateFixpoint(programSource, options) {
    return new FixpointEngine(parse(programSource), options);
}
//# sourceMappingURL=fixpoint.js.map