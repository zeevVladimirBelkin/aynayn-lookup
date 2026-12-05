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
import { transTable } from "../../legacy/tables.js";

(function () {
  const mappingBody = document.getElementById("mapping-body");

  if (!mappingBody) {
    return;
  }

  const table = transTable;
  const keys = Object.keys(table).map(function (key) {
    return Number(key);
  }).sort(function (a, b) {
    return a - b;
  });

  function renderDescriptionContent(target, value) {
    if (Array.isArray(value)) {
      for (const part of value) {
        renderDescriptionContent(target, part);
      }
      return;
    }

    if (!value && value !== 0) {
      return;
    }

    if (typeof value === "string" || typeof value === "number") {
      const wrapper = document.createElement("span");
      wrapper.innerHTML = String(value);
      while (wrapper.firstChild) {
        target.appendChild(wrapper.firstChild);
      }
      return;
    }

    if (typeof value === "object" && value.tag) {
      const element = document.createElement(value.tag);
      if (value.style) {
        element.setAttribute("style", value.style);
      }
      if (value._attr) {
        for (const [name, attrValue] of Object.entries(value._attr)) {
          element.setAttribute(name, attrValue);
        }
      }
      renderDescriptionContent(element, value.add);
      target.appendChild(element);
    }
  }

  let previousHebrew = "";

  for (const key of keys) {
    const entry = table[key];
    if (!entry || !entry.h || entry.scpd) {
      continue;
    }

    const sourceCharacter = String.fromCodePoint(key);
    const transliterated = entry.h;
    const description = entry.dsc || "";

    if ((sourceCharacter === transliterated && !description) || (!description && previousHebrew === transliterated)) {
      continue;
    }

    const row = document.createElement("tr");

    const sourceCell = document.createElement("td");
    sourceCell.className = "mytd";
    sourceCell.textContent = sourceCharacter;
    row.appendChild(sourceCell);

    const targetCell = document.createElement("td");
    targetCell.className = "mytd";
    targetCell.textContent = transliterated;
    row.appendChild(targetCell);

    const descriptionCell = document.createElement("td");
    if (entry.href) {
      const anchor = document.createElement("a");
      anchor.href = entry.href;
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      renderDescriptionContent(anchor, description || "\u00A0");
      descriptionCell.appendChild(anchor);
    } else {
      renderDescriptionContent(descriptionCell, description || "\u00A0");
    }
    row.appendChild(descriptionCell);

    const classCell = document.createElement("td");
    if (entry.moon || entry.sun) {
      const anchor = document.createElement("a");
      anchor.href = "https://he.wikipedia.org/wiki/%D7%90%D7%95%D7%AA%D7%99%D7%95%D7%AA_%D7%A9%D7%9E%D7%A9_%D7%95%D7%99%D7%A8%D7%97";
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      anchor.textContent = entry.moon ? "\u263D" : "\u2609";
      classCell.appendChild(anchor);
    } else {
      classCell.innerHTML = "\u00A0";
    }
    row.appendChild(classCell);

    mappingBody.appendChild(row);
    previousHebrew = transliterated;
  }
})();
