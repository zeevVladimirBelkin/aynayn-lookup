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
(function (global) {
  if (global.top === global) {
    return;
  }

  const root = global.document.documentElement;
  if (!root) {
    return;
  }
  const marker = "data-aynayn-abyssinica-frame";
  if (root.getAttribute && root.getAttribute(marker)) {
    return;
  }
  if (root.setAttribute) {
    root.setAttribute(marker, "true");
  }

  const api = global.browser || global.chrome;
  if (!api || !api.runtime || !api.runtime.getURL) {
    return;
  }

  const script = global.document.createElement("script");
  script.src = api.runtime.getURL(
    "providers/injectable/abyssinica-frame-main.js"
  );
  script.async = false;
  script.onload = script.onerror = function () {
    script.remove();
  };
  root.appendChild(script);
})(window);
