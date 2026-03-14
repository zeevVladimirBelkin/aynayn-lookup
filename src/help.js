(function () {
  const mappingBody = document.getElementById("mapping-body");

  if (!mappingBody || !window.com || !window.com.zeevbelkin || !window.com.zeevbelkin.alifAlef) {
    return;
  }

  const table = window.com.zeevbelkin.alifAlef.transTable;
  const keys = Object.keys(table).map(function (key) {
    return Number(key);
  }).sort(function (a, b) {
    return a - b;
  });

  let previousHebrew = "";

  for (const key of keys) {
    const entry = table[key];
    if (!entry || !entry.h || entry.scpd) {
      continue;
    }

    const sourceCharacter = String.fromCharCode(key);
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
      anchor.innerHTML = description || "\u00A0";
      descriptionCell.appendChild(anchor);
    } else {
      descriptionCell.innerHTML = description || "\u00A0";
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
