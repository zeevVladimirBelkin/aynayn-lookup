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
const CLICK_MATCH_MS = 3000;
const NAVIGATION_TIMEOUT_MS = 60000;
const WEB_NAVIGATIONS = { url: [{ schemes: ["http", "https"] }] };

function webUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function isFramingError(error) {
  if (error === "net::ERR_BLOCKED_BY_RESPONSE") return true;
  // Gecko reports the numeric nsresult for X-Frame-Options and CSP frame-ancestors violations.
  const geckoError = /^Error code (-?\d+)$/.exec(error);
  const code = geckoError ? Number(geckoError[1]) >>> 0 : 0;
  return code === 0x805a0060 || code === 0x805a0062;
}

async function readEmbeddedRoutes(runtime) {
  const resources = runtime.getManifest().declarative_net_request?.rule_resources || [];
  const rulesets = await Promise.all(resources.filter(resource => resource.enabled).map(async resource => {
    const response = await fetch(runtime.getURL(resource.path));
    return response.json();
  }));
  return rulesets.flat()
    .filter(({ action, condition }) => action.type === "modifyHeaders" && action.responseHeaders?.length &&
      condition.resourceTypes?.includes("sub_frame") && condition.regexFilter)
    .map(({ condition }) => new RegExp(condition.regexFilter, condition.isUrlFilterCaseSensitive ? "" : "i"));
}

export async function watchBlockedProviderLinks({ runtime, tabs, webNavigation }, onBlockedLink,
  { context, previewNavigationHandlers } = {}) {
  if (!webNavigation) return () => {};
  const tabId = context?.tabId ?? (await tabs?.getCurrent?.())?.id;
  const parentFrameId = context?.frameId ?? 0;
  if (!Number.isInteger(tabId)) return () => {};
  const embeddedRoutes = await readEmbeddedRoutes(runtime).catch(() => null);
  const attempts = new Map();

  function isProviderNavigation(details) {
    return details.tabId === tabId && details.frameId > 0 && details.parentFrameId === parentFrameId;
  }

  function forget(frameId) {
    clearTimeout(attempts.get(frameId)?.expiry);
    attempts.delete(frameId);
  }

  function remember(frameId, update) {
    const attempt = attempts.get(frameId) || {};
    clearTimeout(attempt.expiry);
    Object.assign(attempt, update);
    attempt.expiry = setTimeout(() => attempts.delete(frameId), NAVIGATION_TIMEOUT_MS);
    attempts.set(frameId, attempt);
    return attempt;
  }

  async function openIfBlocked(frameId, { click, start, blockedUrl }) {
    // Either event can arrive first. Match the click to the navigation's initial URL,
    // since a server redirect can report a different URL when the browser blocks it.
    if (!click || !start || !blockedUrl ||
        click.url.split("#")[0] !== start.url.split("#")[0] ||
        Math.abs(click.time - start.time) > CLICK_MATCH_MS) {
      return;
    }
    forget(frameId);
    if (!embeddedRoutes || embeddedRoutes.some(route => route.test(blockedUrl.split("#")[0]))) return;
    try {
      const { url, sourceUrl, frameName } = click;
      await onBlockedLink({ url, sourceUrl, frameName });
    } catch {
      // The destination window may have closed.
    }
  }

  function onClick(message, sender) {
    if (message?.type !== "aynayn-service-link-click" || sender.tab?.id !== tabId || !(sender.frameId > 0)) {
      return;
    }
    const url = webUrl(message.url);
    if (!url) return;
    const senderUrl = webUrl(sender.url);
    // The sender URL can still refer to the original document after pushState.
    let sourceUrl = webUrl(message.sourceUrl) || senderUrl;
    if (senderUrl && new URL(sourceUrl).origin !== new URL(senderUrl).origin) {
      sourceUrl = senderUrl;
    }
    const frameId = sender.frameId;
    const attempt = remember(frameId, {
      click: {
        url,
        sourceUrl,
        frameName: message.frameName,
        time: performance.now()
      }
    });
    openIfBlocked(frameId, attempt);
  }

  function onStart(details) {
    if (!isProviderNavigation(details)) return;
    const url = webUrl(details.url);
    if (url) {
      const previous = attempts.get(details.frameId)?.start?.preview;
      const preview = previewNavigationHandlers?.(url, details.frameId) ??
        (previous?.continuesLookup?.(url) ? previous : undefined);
      remember(details.frameId, {
        start: { url, time: performance.now(), preview },
        blockedUrl: ""
      });
    }
  }

  function onCommit(details) {
    if (!isProviderNavigation(details)) return;
    const preview = attempts.get(details.frameId)?.start?.preview;
    if (preview?.retryLogin?.(details.url) || !preview?.continuesLookup?.(details.url)) {
      forget(details.frameId);
    }
  }

  function onHistoryChange(details) {
    if (attempts.get(details.frameId)?.start?.preview?.retryLogin) onCommit(details);
  }

  function onError(details) {
    if (!isProviderNavigation(details)) return;
    const attempt = attempts.get(details.frameId);
    const url = webUrl(details.url);
    if (!attempt?.start || !url) return;
    const code = Number(/^Error code (-?\d+)$/.exec(details.error)?.[1]) >>> 0;
    const aborted = /ERR_ABORTED|NS_BINDING_ABORTED/.test(details.error) || code === 0x804b0002;
    if (attempt.start.preview && !aborted) {
      forget(details.frameId);
      if (!attempt.start.preview.retryLogin?.(url)) attempt.start.preview.onFailure();
      return;
    }
    if (!isFramingError(details.error)) return;
    attempt.blockedUrl = url;
    openIfBlocked(details.frameId, attempt);
  }

  runtime.onMessage.addListener(onClick);
  webNavigation.onBeforeNavigate.addListener(onStart, WEB_NAVIGATIONS);
  webNavigation.onCommitted.addListener(onCommit, WEB_NAVIGATIONS);
  webNavigation.onHistoryStateUpdated?.addListener(onHistoryChange, WEB_NAVIGATIONS);
  webNavigation.onErrorOccurred.addListener(onError, WEB_NAVIGATIONS);
  return () => {
    runtime.onMessage.removeListener(onClick);
    webNavigation.onBeforeNavigate.removeListener(onStart);
    webNavigation.onCommitted.removeListener(onCommit);
    webNavigation.onHistoryStateUpdated?.removeListener(onHistoryChange);
    webNavigation.onErrorOccurred.removeListener(onError);
    for (const frameId of attempts.keys()) forget(frameId);
  };
}
