/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the  &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { recoverSourceParts } from "../../alifAlef.js";
import { arabicPassages } from "../model.js";
import { activeTashkeelMode } from "../modes.js";
import { refreshTashkeelParts } from "../refresh.js";
import { filterRawiReadings } from "./filter.js";

let worker, requestId = 0;
const pending = new Map();

function getWorker() {
    if (worker) return worker;
    const instance = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    instance.addEventListener("message", ({ data: { id, predictions, error } }) => {
        const request = pending.get(id);
        if (!request) return;
        pending.delete(id);
        if (error) request.reject(new Error(error));
        else request.resolve(predictions);
    });
    const discard = ({ message }) => {
        instance.terminate();
        worker = undefined;
        const error = new Error(message || "The Rawi worker stopped.");
        for (const request of pending.values()) request.reject(error);
        pending.clear();
    };
    instance.addEventListener("error", discard);
    instance.addEventListener("messageerror", discard);
    worker = instance;
    return instance;
}

function infer(passages) {
    const instance = getWorker();
    const id = ++requestId;
    return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        try {
            instance.postMessage({ id, passages });
        } catch (error) {
            pending.delete(id);
            reject(error);
        }
    });
}

export async function prepareRawiTashkeel(model, preferences) {
    const mode = activeTashkeelMode(preferences);
    if (!mode || mode === "statistical" || model.tashkeelReadings ||
        !/[ء-غف-يٱ]/u.test(model.input) || typeof Worker === "undefined") return model;

    const original = model.wordContext?.text ?? model.input;
    const firstStage = recoverSourceParts(original, { ...preferences, restoreArabicSourceHarakat: false });
    const passages = [...arabicPassages(firstStage)];
    if (!passages.length) return model;
    try {
        const predictions = await infer(passages.map(passage => passage.map(({ word }) => word.bare)));
        const readings = filterRawiReadings(passages, firstStage, predictions, mode === "balanced");
        return refreshTashkeelParts(model, preferences, readings);
    } catch (error) {
        console.warn("Unable to run Rawi INT8. Using statistical Tashkeel.", error);
        return model;
    }
}
