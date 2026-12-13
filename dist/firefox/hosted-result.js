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
const hostApi = globalThis.browser || globalThis.chrome;
export const HOST = "https://zeevvladimirbelkin.github.io/aynayn-helper-site/result.html";
const LOCAL = hostApi?.runtime?.getURL?.("result.html");
const GATE = hostApi?.runtime?.getURL?.("result-host.html");
const SESSION = "aynaynHostedResult";
const FALLBACK = "aynaynHostedResultFallback";
const firefoxHost = LOCAL?.startsWith("moz-extension:");
const supported = (firefoxHost || (LOCAL?.startsWith("chrome-extension:") && !!hostApi.runtime.getContexts)) &&
  !!hostApi.storage?.session && !!hostApi.scripting?.executeScript;

export async function hostedResultPreference() {
  if (!supported) return {enabled: false, revision: null};
  const saved = await hostApi.storage.local.get(["allowResultExtensions", "allowResultExtensionsRevision"]);
  return {enabled: saved.allowResultExtensions === true, revision: saved.allowResultExtensionsRevision ?? null};
}

export async function hostedResultEnabled() {
  return (await hostedResultPreference()).enabled;
}

// Reuse the existing window; do not retry a failed hosted attempt until the
// user changes the setting or opens a different results window.
export async function reconcileResultMode(tab, preference) {
  const url = tab.pendingUrl || tab.url;
  if (url === HOST && !preference.enabled) {
    await navigateResult(tab.id, false);
    return true;
  }
  if (url !== LOCAL || !preference.enabled) return false;
  const fallback = (await hostApi.storage.session.get(FALLBACK))[FALLBACK];
  if (fallback?.tabId === tab.id && fallback.revision === preference.revision) return false;
  await navigateResult(tab.id, true, {fromLocal: true, revision: preference.revision});
  return true;
}

// Never use a tab found by URL alone. A user may have opened the same site.
export async function hostedResultTab() {
  if (!supported) return null;
  try {
    const saved = (await hostApi.storage.session.get(SESSION))[SESSION];
    if (!saved) return null;
    const tab = await hostApi.tabs.get(saved.tabId);
    if ((tab.pendingUrl || tab.url) !== HOST) return null;
    const parent = await hostApi.webNavigation.getFrame({tabId: tab.id, frameId: 0});
    if (firefoxHost) {
      if (parent?.url !== HOST || !saved.token) return null;
      const [check] = await hostApi.scripting.executeScript({
        target: {tabId: tab.id, frameIds: [0]},
        func: token => globalThis.aynaynCheckHost?.(token) === true,
        args: [saved.token]
      });
      return check?.result ? tab : null;
    }
    const children = await hostApi.runtime.getContexts({
      tabIds: [tab.id], documentIds: [saved.child], documentUrls: [LOCAL]
    });
    return parent?.documentId === saved.parent && parent.url === HOST && children.length === 1 ? tab : null;
  } catch {
    return null;
  }
}

// Runs in the isolated world. Only the shortened window title is shared.
function mountGate(src, verifiedEmpty) {
  if (location.href !== "https://zeevvladimirbelkin.github.io/aynayn-helper-site/result.html" || window !== top ||
      document.contentType !== "text/html" || !document.body) return "unexpected document";
  const initialTitle = document.head.firstElementChild;
  if (initialTitle && (document.head.childElementCount !== 1 || initialTitle.localName !== "title" ||
      initialTitle.attributes.length || initialTitle.childElementCount ||
      !["", "Ayn Ayn"].includes(initialTitle.textContent))) return "extra head elements";
  if (document.body.childElementCount || document.body.textContent.trim()) {
    // Content scripts may have inserted empty or hidden UI roots. Never
    // mount over active content, error messages or visible controls.
    const nodes = [...document.body.querySelectorAll("*")];
    // Some extensions install a zero-size SVG sprite in the host body.
    // Accept geometry only inside non-rendering symbols. Inspect every
    // descendant, including those that have no CSS layout box.
    const svgNS = "http://www.w3.org/2000/svg";
    function spritePart(el) {
      const root = el.closest("svg");
      if (!root || root.parentElement !== document.body || root.namespaceURI !== svgNS ||
          el.namespaceURI !== svgNS) return false;
      const name = el.localName;
      if (el === root) {
        const box = root.getBoundingClientRect();
        if (box.width * box.height !== 0 || !root.querySelector("symbol")) return false;
      } else if (name === "symbol" || name === "defs") {
        if (el.parentElement !== root && !(name === "symbol" && el.parentElement.localName === "defs"))
          return false;
      } else if (!el.closest("symbol") ||
                 !/^(g|path|polygon|polyline|rect|circle|ellipse|line|title|desc)$/.test(name)) {
        return false;
      }
      return [...el.attributes].every(attr =>
        !/^(on|href$|src$|base$)/i.test(attr.localName) &&
        !/url\s*\(|@import|\\|\/\*/i.test(attr.value));
    }
    for (const el of nodes) {
      const handler = el.getAttributeNames().some(name => name.startsWith("on"));
      const invalid = el.namespaceURI === svgNS || el.closest("svg")
        ? !spritePart(el)
        : !/^(div|span|[a-z][a-z0-9]*-[a-z0-9-]+)$/.test(el.localName);
      if (handler || invalid) return "unexpected body elements";
    }
    if (document.body.innerText.trim()) return "visible body text";
    if (nodes.some(el => {
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
    })) return "visible body elements";
    if (!verifiedEmpty) return "verify empty source";
  }
  if ([document.documentElement, document.head, document.body].some(el => el.attributes.length))
    return "extra document attributes";
  document.title = "Ayn Ayn";
  const container = document.createElement("div");
  const root = container.attachShadow({ mode: "closed" });
  const frame = document.createElement("iframe");
  frame.title = "AynAyn results";
  const extensionOrigin = new URL(src).origin;
  window.addEventListener("message", event => {
    if (event.origin !== extensionOrigin || event.source !== frame.contentWindow ||
        event.data?.type !== "aynayn-result-title" ||
        location.href !== "https://zeevvladimirbelkin.github.io/aynayn-helper-site/result.html") return;
    const summary = event.data.summary;
    if (typeof summary !== "string" || summary.length > 30) return;
    document.title = summary ? "Ayn Ayn -- " + summary : "Ayn Ayn";
  });
  frame.referrerPolicy = "no-referrer";
  frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0";
  frame.src = src;
  root.append(frame);
  document.body.append(container);
  // Firefox uses a per-document isolated-world closure for popup reuse.
  if (src.startsWith("moz-extension:")) {
    globalThis.aynaynCheckHost = token => token === src && frame.isConnected;
  }
  return true;
}

async function mount(tabId, signal, progress) {
  const target = {tabId, frameId: 0};
  let parent;
  while (!signal.aborted) {
    const tab = await hostApi.tabs.get(tabId);
    if (!tab.pendingUrl && tab.status === "complete" && tab.url !== "about:blank") {
      if (tab.url !== HOST) {
        throw Error("Unexpected result host");
      }
      parent = await hostApi.webNavigation.getFrame(target);
      break;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  if ((!firefoxHost && !parent?.documentId) || parent?.url !== HOST || parent.errorOccurred || signal.aborted)
    throw Error("Missing result host");

  const src = GATE + "#" + crypto.randomUUID();
  let gateFrame;
  let finish;
  const ready = new Promise(resolve => { finish = resolve; });
  function handshake(msg, sender, reply) {
    if (sender.tab?.id !== tabId || sender.tab.url !== HOST || !sender.frameId ||
        sender.id !== hostApi.runtime.id || signal.aborted) return;
    if (msg?.type === "aynayn-host-gate" && !gateFrame && GATE + msg.token === src &&
        (sender.url === src || (firefoxHost && sender.url === GATE))) {
      gateFrame = sender.frameId;
      reply(true);
    } else if (firefoxHost && msg?.type === "aynayn-host-session" && sender.url === LOCAL &&
               gateFrame && sender.frameId === gateFrame) {
      hostApi.storage.session.get("resultWindowAllowed").then(
        state => reply(state.resultWindowAllowed === true), () => reply(false)
      );
      return true;
    } else if (msg?.type === "aynayn-host-ready" && sender.url === LOCAL &&
               gateFrame && sender.frameId === gateFrame && (firefoxHost || sender.documentId)) {
      finish(sender.documentId || gateFrame);
      reply(true);
    }
  }
  hostApi.runtime.onMessage.addListener(handshake);
  try {
    const inject = verified => hostApi.scripting.executeScript({
      target: firefoxHost ? {tabId, frameIds: [0]} : {tabId, documentIds: [parent.documentId]},
      func: mountGate, args: [src, verified]
    });
    let [status] = await inject(false);
    if (status?.result === "verify empty source") {
      progress.verifyingSource = true;
      const response = await fetch(HOST, {
        redirect: "error", credentials: "omit", cache: "no-store", signal
      });
      if (response.status !== 200 || response.url !== HOST ||
          !/^text\/html(?:;|$)/i.test(response.headers.get("content-type") || "") ||
          !/^\s*<html>\s*(?:<head>\s*<title>(?:Ayn Ayn)?<\/title>\s*<\/head>\s*)?<body>\s*<\/body>\s*<\/html>\s*$/i.test(await response.text()))
        throw Error("Unexpected HTML source");
      [status] = await inject(true);
    }
    if (status?.result !== true || signal.aborted) {
      throw Error("Invalid result host");
    }
    const child = await Promise.race([ready, new Promise(resolve =>
      signal.addEventListener("abort", () => resolve(null), {once:true}))]);
    if (!child || signal.aborted || !(await hostedResultEnabled())) throw Error("Not ready");
    const session = firefoxHost ? {tabId, token: src} : {tabId, parent: parent.documentId, child};
    await hostApi.storage.session.set({[SESSION]: session});
    if (!await hostedResultTab()) throw Error("Result frame changed");
  } finally {
    hostApi.runtime.onMessage.removeListener(handshake);
  }
}

export async function navigateResult(tabId, hosted, {fromLocal = false, revision = null} = {}) {
  if (!hosted) return hostApi.tabs.update(tabId, {url: LOCAL});
  const controller = new AbortController();
  const progress = {verifyingSource: false};
  // Allow one additional network round trip only for modified documents.
  let timeout = setTimeout(() => {
    if (progress.verifyingSource) timeout = setTimeout(() => controller.abort(), 4000);
    else controller.abort();
  }, 5500);
  try {
    const timedOut = new Promise((_, reject) =>
      controller.signal.addEventListener("abort", () => reject(Error("Timed out")), {once:true}));
    const open = (async () => {
      if (fromLocal) await hostApi.tabs.update(tabId, {url: HOST});
      if (controller.signal.aborted) throw Error("Timed out");
      return mount(tabId, controller.signal, progress);
    })();
    await Promise.race([open, timedOut]);
  } catch {
    // Preserve local fallback for this tab and this setting revision.
    // This state must survive suspension of the background service worker.
    controller.abort();
    await hostApi.storage.session.set({[FALLBACK]: {tabId, revision}}).catch(() => {});
    await hostApi.tabs.update(tabId, {url: LOCAL});
  } finally {
    controller.abort();
    clearTimeout(timeout);
  }
}
