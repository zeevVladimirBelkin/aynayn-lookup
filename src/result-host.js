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
// This public entry point contains no UI or lookup data.
if (window !== top && parent === top && location.hash) {
  (globalThis.browser || chrome).runtime.sendMessage({type: "aynayn-host-gate", token: location.hash}).then(allowed => {
    if (allowed === true) location.replace(chrome.runtime.getURL("result.html"));
  }).catch(() => {});
} else if (window.frameElement && parent.location.href === chrome.runtime.getURL("result.html")) {
  // frameElement is null across origins. Only our own packaged result page
  // can select a local child. Never accept a URL from the web host.
  const page = window.frameElement.dataset.localPage;
  if (/^(?:translitFrame|options|assets\/doc-tabs\/(?:help|about|support|privacy|license_frame|third-party-notices))\.html$/.test(page)) {
    location.replace(chrome.runtime.getURL(page));
  }
}
