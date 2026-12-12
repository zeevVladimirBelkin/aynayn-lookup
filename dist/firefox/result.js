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
import { LookupController } from "./result/lookup-controller.js";

const hosted = window !== top && location.protocol === "chrome-extension:";
// Only the transliteration container is needed at startup. In particular,
// a slow network resource in a documentation pane must not delay lookup.
const translitReady = new Promise(resolve => {
  const frame = document.getElementById("result-frame");
  const expected = new URL(frame.dataset.localPage, location.href).href;
  function loaded() {
    if (frame.contentDocument?.URL !== expected) return;
    frame.removeEventListener("load", loaded);
    resolve();
  }
  frame.addEventListener("load", loaded);
});
for (const frame of document.querySelectorAll("iframe[data-local-page]")) {
  frame.src = hosted ? "result-host.html" : frame.dataset.localPage;
}
await translitReady;
const controller = new LookupController({ document });
controller.initialize();
window.addEventListener("pagehide", () => controller.dispose(), { once: true });
