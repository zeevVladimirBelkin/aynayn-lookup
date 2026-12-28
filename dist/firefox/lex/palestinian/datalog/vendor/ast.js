const generatedReferenceIds = new WeakMap();
let nextGeneratedReferenceId = 1;
export function externalRef(type, value, id) {
    if (typeof type !== "string" || !/^[a-z][A-Za-z0-9_]*$/.test(type))
        throw new TypeError("External reference type must be a lowercase identifier");
    if (value === null || typeof value !== "object")
        throw new TypeError("External references require an object value");
    if (id !== undefined && typeof id !== "string")
        throw new TypeError("External reference ID must be a string");
    let referenceId = id;
    if (referenceId === undefined) {
        referenceId = generatedReferenceIds.get(value);
        if (referenceId === undefined) {
            referenceId = "auto:" + nextGeneratedReferenceId++;
            generatedReferenceIds.set(value, referenceId);
        }
    }
    if (!referenceId)
        throw new TypeError("External reference ID must not be empty");
    return Object.freeze({ kind: "reference", type, id: referenceId, value });
}
export function getExternalValue(term, expectedType) {
    if (term.kind !== "reference")
        throw new TypeError("Expected an external reference term");
    if (expectedType !== undefined && term.type !== expectedType) {
        throw new TypeError("Expected external reference ref(" + expectedType + "), got ref(" + term.type + ")");
    }
    return term.value;
}
export function termIdentity(term) {
    switch (term.kind) {
        case "variable": return "var:" + JSON.stringify(term.name);
        case "atom": return "atom:" + JSON.stringify(term.value);
        case "string": return "string:" + JSON.stringify(term.value);
        case "number": return "number:" + (Object.is(term.value, -0) ? "-0" : String(term.value));
        case "reference": return "ref:" + JSON.stringify(term.type) + ":" + JSON.stringify(term.id);
        case "compound": return "compound:" + JSON.stringify(term.functor) + "(" + term.args.map(termIdentity).join(",") + ")";
        case "list": return "list:[" + term.items.map(termIdentity).join(",") + "]" + (term.tail ? "|" + termIdentity(term.tail) : "");
    }
}
export function tupleIdentity(terms) {
    return "tuple:[" + terms.map(termIdentity).join(",") + "]";
}
export function bindingsIdentity(bindings) {
    return Object.keys(bindings).sort().map((name) => JSON.stringify(name) + "=" + termIdentity(bindings[name])).join("|");
}
//# sourceMappingURL=ast.js.map