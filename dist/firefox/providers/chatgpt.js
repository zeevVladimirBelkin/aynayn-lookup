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
import { AynAyn } from "../common-module.js";
import { buildTranslationPrompt, isEtymologyLookupText } from "./ai/prompts.js";

const CHATGPT_ORIGIN = "https://chatgpt.com";

function chatGptUrl(value) {
  try {
    const url = new URL(value);
    if (url.origin === CHATGPT_ORIGIN && !url.username && !url.password) return url;
  } catch {
    return null;
  }
  return null;
}

export function buildLinks(model, preferences, frameSandbox) {
  if (preferences.chatgpt !== true) return [];
  const query = AynAyn.normalizeText(model.input);
  if (!query) return [];

  const targets = AynAyn.LOOKUP_TARGET_LANGUAGES;
  const target = targets.find(language => language.code === preferences.primaryLookupLanguage) ||
    targets.find(language => language.code === "en");
  const etymology = isEtymologyLookupText(query);
  let prompt = buildTranslationPrompt(query, { code: "auto" }, target, etymology);
  if (target.code === "ru" && etymology) prompt += ". Ответь по-русски.";

  const url = new URL("/", CHATGPT_ORIGIN);
  url.searchParams.set("q", prompt);
  url.searchParams.set("temporary-chat", "true");
  return [{
    title: "ChatGPT",
    url: url.href,
    embedDirect: true,
    frameSandbox,
    frameOptions: { chatGptLookupPrompt: prompt }
  }];
}

export function guestLookupUrl(value) {
  const url = chatGptUrl(value);
  if (url?.pathname !== "/" ||
      url.searchParams.get("temporary-chat") !== "true" || !url.searchParams.get("q")) return "";
  url.searchParams.delete("temporary-chat");
  return url.href;
}

export function isLoginUrl(value) {
  return /^\/auth\/login\/?$/.test(chatGptUrl(value)?.pathname || "");
}

export function isHomeUrl(value) {
  return chatGptUrl(value)?.pathname === "/";
}
