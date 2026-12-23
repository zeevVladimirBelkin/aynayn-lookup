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
import { recoverSourceParts } from "../../alifAlef.js";
import { arabicPassages, tashkeelWord } from "../model.js";
import { AynAyn } from "../../../common-module.js";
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
        const error = new Error(message || "The Arabic inference worker stopped.");
        for (const request of pending.values()) request.reject(error);
        pending.clear();
    };
    instance.addEventListener("error", discard);
    instance.addEventListener("messageerror", discard);
    worker = instance;
    return instance;
}

function infer(payload) {
    const instance = getWorker();
    const id = ++requestId;
    return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        try {
            instance.postMessage({ id, ...payload });
        } catch (error) {
            pending.delete(id);
            reject(error);
        }
    });
}

export async function prepareRawiTashkeel(model, preferences) {
    const mode = activeTashkeelMode(preferences);
    if ((mode !== "balanced" && mode !== "coverage") || model.tashkeelReadings ||
        !/[ء-غف-يٱ]/u.test(model.input) || typeof Worker === "undefined") return model;

    const original = model.wordContext?.text ?? model.input;
    const firstStage = recoverSourceParts(original, { ...preferences, restoreArabicSourceHarakat: false });
    const passages = [...arabicPassages(firstStage)];
    if (!passages.length) return model;
    try {
        const predictions = await infer({ passages: passages.map(passage => passage.map(({ word }) => word.bare)) });
        const readings = filterRawiReadings(passages, firstStage, predictions, mode === "balanced");
        return refreshTashkeelParts(model, preferences, readings);
    } catch (error) {
        console.warn("Unable to run Rawi INT8. Using statistical Tashkeel.", error);
        return model;
    }
}

export async function preparePalestinianPhonetics(model, preferences) {
    if (AynAyn.resolveArabicReadingProfile(preferences) !== "urbanPalestinian" ||
        preferences?.urbanPalestinianNeural !== true ||
        preferences?.translitDisplayMode === "original" ||
        preferences?.translitTarget === "latin" && preferences?.smartLatin === false ||
        model.palestinianPhonetics || typeof Worker === "undefined") return model;

    const candidates = [];
    for (const [index, part] of model.parts.entries()) {
        if (!part.isword) continue;
        const pointed = (part.sourceVocalization?.text ?? part.src).normalize("NFC");
        const word = tashkeelWord(pointed);
        // The model does not support dagger alif or conflicting/unknown marks.
        if (!word || pointed.includes("\u0670") ||
            !word.marks.some(marks => marks.some(mark => /[\u064b-\u0650]/u.test(mark)))) continue;
        const partIndex = model.parts.length === 1 && Number.isInteger(model.wordContext?.partIndex)
            ? model.wordContext.partIndex : index;
        candidates.push({ partIndex, source: part.src, pointed });
    }
    if (!candidates.length) return model;
    try {
        const predictions = await infer({ kind: "palestinian", words: candidates.map(candidate => candidate.pointed) });
        const readings = new Map();
        candidates.forEach((candidate, index) => {
            const prediction = predictions[index];
            if (prediction) readings.set(candidate.partIndex, { ...candidate, prediction });
        });
        return refreshTashkeelParts(model, preferences, model.tashkeelReadings, readings);
    } catch (error) {
        console.warn("Unable to run Palestinian phonetic correction. Using rule-based pronunciation.", error);
        return model;
    }
}

export async function prepareArabicReading(model, preferences) {
    const vocalized = await prepareRawiTashkeel(model, preferences);
    return preparePalestinianPhonetics(vocalized, preferences);
}
