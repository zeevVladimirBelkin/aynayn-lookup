/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the  &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import * as ort from "../../../onnxruntime/ort.wasm.min.mjs";

const maxSequenceLength = 1024;
const isHaraka = /^[\u064b-\u0652\u0670]$/u;
let runtime;
const queue = [];

async function initialize() {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmPaths = new URL("../../../onnxruntime/", import.meta.url).href;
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

async function runQueue() {
    while (queue.length) {
        const { id, passages } = queue[0];
        try {
            const predictions = await predict(passages);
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
