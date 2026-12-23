/*
SPDX-License-Identifier: CPAL-1.0

The contents of this file are subject to the Common Public Attribution
License Version 1.0 (the “License”); you may not use this file except in
compliance with the License. You may obtain a copy of the License at
https://opensource.org/license/CPAL-1.0. The License is based on the Mozilla
Public License Version 1.1 but Sections 14 and 15 have been added to cover
use of software over a computer network and provide for limited attribution
for the Original Developer.
In addition, Exhibit A has been modified to be consistent with Exhibit B.

Software distributed under the License is distributed on an “AS IS” basis,
WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for
the specific language governing rights and limitations under the License.

The Original Code is AynAyn Lookup.
The Initial Developer of the Original Code is Zeev Belkin. All portions of
the code written by Zeev Belkin are Copyright (c) 2009, 2010, 2011, 2026
Zeev Belkin. All Rights Reserved.
*/
import * as ort from "../../../onnxruntime/ort.wasm.min.mjs";
import { createPalestinianPhoneticsModel, encodeWord } from "./vendor/palestinian/palestinian-phonetics.js";

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = new URL("../../../onnxruntime/", import.meta.url).href;

const maxSequenceLength = 1024;
const isHaraka = /^[\u064b-\u0652\u0670]$/u;
let runtime, palestinianRuntime;
const queue = [];

async function initialize() {
    const response = await fetch(new URL("./vendor/rawi/vocab.json", import.meta.url));
    if (!response.ok) throw new Error("Unable to load the Rawi vocabulary.");
    const { char_to_idx: characters, diac_to_idx: classes } = await response.json();
    const marks = new Map(Object.entries(classes).map(([label, id]) =>
        [id, id === 0 ? [] : [...new Set([...label].filter(mark => isHaraka.test(mark)))]]));
    const model = new URL("./vendor/rawi/rawi_ensemble.int8.onnx", import.meta.url);
    const session = await ort.InferenceSession.create(model.href, { executionProviders: ["wasm"] });
    return { session, characters, marks };
}

function* batches(words) {
    let start = 0, length = 0;
    for (const [index, word] of words.entries()) {
        if (length && length + 1 + word.length > maxSequenceLength) {
            yield words.slice(start, index);
            start = index;
            length = 0;
        }
        length += (length ? 1 : 0) + word.length;
    }
    if (length) yield words.slice(start);
}

async function predictBatch(words, { session, characters, marks }) {
    if (words[0].length > maxSequenceLength) return [null];
    const encoding = BigInt64Array.from(words.join(" "), character => {
        const bare = character.normalize("NFD").replace(/\p{Mn}/gu, "");
        return BigInt(characters[bare] ?? characters["<UNK>"]);
    });
    const input = new ort.Tensor("int64", encoding, [1, encoding.length]);
    let output;
    try {
        ({ gated_cls: output } = await session.run({ input }, ["gated_cls"]));
        const classes = output.data;
        if (classes.length !== encoding.length) throw new Error("Unexpected Rawi output length.");
        let offset = 0;
        return words.map(word => {
            const result = Array.from(word, () => marks.get(Number(classes[offset++])) ?? []);
            offset++;
            return result;
        });
    } finally {
        output?.dispose();
        input.dispose();
    }
}

async function predict(passages) {
    runtime ??= await initialize();
    const predictions = [];
    for (const words of passages) {
        const result = [];
        for (const batch of batches(words)) result.push(...await predictBatch(batch, runtime));
        predictions.push(result);
    }
    return predictions;
}

async function predictPalestinian(words) {
    palestinianRuntime ??= await createPalestinianPhoneticsModel({
        ort,
        modelUrl: new URL("./vendor/palestinian/model.onnx", import.meta.url).href,
        metadataUrl: new URL("./vendor/palestinian/runtime-metadata.json", import.meta.url).href
    });
    const predictions = Array(words.length).fill(null);
    // Reject unsupported words individually; one foreign character must not
    // prevent correction of the rest of the passage. Bound padded batches.
    for (let start = 0; start < words.length; start += 256) {
        const active = [];
        for (let index = start; index < Math.min(start + 256, words.length); index++) {
            const word = words[index];
            if (typeof word !== "string" || word.length > 128) continue;
            try {
                if (encodeWord(word, palestinianRuntime.metadata).vowelEvidence) active.push(index);
            } catch {
                // Unknown grapheme or invalid input: retain the ordinary reading.
            }
        }
        if (!active.length) continue;
        const result = await palestinianRuntime.predictWords(active.map(index => words[index]));
        active.forEach((index, i) => { predictions[index] = result[i]; });
    }
    return predictions;
}

async function runQueue() {
    while (queue.length) {
        const { id, kind, passages, words } = queue[0];
        try {
            const predictions = kind === "palestinian" ? await predictPalestinian(words) : await predict(passages);
            self.postMessage({ id, predictions });
        } catch (error) {
            self.postMessage({ id, error: error?.message ?? String(error) });
        }
        queue.shift();
    }
}

self.addEventListener("message", ({ data }) => {
    queue.push(data);
    if (queue.length === 1) void runQueue();
});
