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

export const CHATGPT_ORIGIN = "https://chatgpt.com";
export const CHATGPT_SIGN_IN_URL = CHATGPT_ORIGIN + "/auth/login";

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
  let prompt = buildTranslationPrompt(query, { code: "auto" }, target, etymology, "extended");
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

function lookupUrl(value) {
  const url = chatGptUrl(value);
  return url?.pathname === "/" && url.searchParams.get("q") ? url : null;
}

export function isChatGptLookupUrl(value) {
  return Boolean(lookupUrl(value));
}

export function guestLookupUrl(value) {
  const url = lookupUrl(value);
  if (url?.searchParams.get("temporary-chat") !== "true") return "";
  url.searchParams.delete("temporary-chat");
  return url.href;
}

export async function prepareChatGptPreview({ declarativeNetRequest, runtime, tabs }) {
  if (!declarativeNetRequest?.updateSessionRules) throw new Error("Session rules are unavailable in this browser.");
  let tabId = (await tabs?.getCurrent?.().catch(() => null))?.id;
  if (!Number.isInteger(tabId) || tabId <= 0) {
    // The hosted results document can be a child of a web page.
    tabId = (await runtime.sendMessage({ type: "aynayn-result-navigation-context" }))?.tabId;
  }
  if (!Number.isInteger(tabId) || tabId <= 0) throw new Error("Could not identify the results tab.");
  const extensionHost = new URL(runtime.getURL("result.html")).hostname;
  await declarativeNetRequest.updateSessionRules({
    removeRuleIds: [tabId],
    addRules: [{
      id: tabId,
      action: {
        type: "modifyHeaders",
        responseHeaders: ["x-frame-options", "content-security-policy"]
          .map(header => ({ header, operation: "remove" }))
      },
      condition: {
        initiatorDomains: [extensionHost],
        tabIds: [tabId],
        resourceTypes: ["sub_frame"],
        regexFilter: "^https://chatgpt\\.com/\\?q=",
        excludedResponseHeaders: [{ header: "cf-mitigated" }]
      }
    }]
  });
}

export function isLoginUrl(value) {
  return /^\/auth\/login\/?$/.test(chatGptUrl(value)?.pathname || "");
}

export function isHomeUrl(value) {
  return chatGptUrl(value)?.pathname === "/";
}
