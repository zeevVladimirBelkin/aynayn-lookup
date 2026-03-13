(function () {
  const lookupInput = document.getElementById("lookup-input");
  const lookupButton = document.getElementById("lookup-button");
  const clearButton = document.getElementById("clear-button");
  const openOptionsButton = document.getElementById("open-options");
  const lookupStatus = document.getElementById("lookup-status");
  const summaryPanel = document.getElementById("summary-panel");
  const partsPanel = document.getElementById("parts-panel");
  const variantsPanel = document.getElementById("variants-panel");
  const linksPanel = document.getElementById("links-panel");
  const scriptLabel = document.getElementById("script-label");
  const originalText = document.getElementById("original-text");
  const transliterationText = document.getElementById("transliteration-text");
  const notes = document.getElementById("notes");
  const partsFlow = document.getElementById("parts-flow");
  const variantList = document.getElementById("variant-list");

  let preferences = null;

  function setStatus(message) {
    lookupStatus.textContent = message || "";
  }

  function toggleHidden(element, hidden) {
    element.classList.toggle("hidden", Boolean(hidden));
  }

  function clearResults() {
    toggleHidden(summaryPanel, true);
    toggleHidden(partsPanel, true);
    toggleHidden(variantsPanel, true);
    linksPanel.innerHTML = "";
    notes.innerHTML = "";
    partsFlow.innerHTML = "";
    variantList.innerHTML = "";
  }

  async function runLookup(text, sourceDescription) {
    const normalized = AynAyn.normalizeText(text);
    lookupInput.value = normalized;

    if (!normalized) {
      clearResults();
      setStatus("Select text in a page or type it here to start a lookup.");
      await AynAyn.saveLookup({ text: "", source: null });
      return;
    }

    const model = AynAynProviders.buildModel(normalized, preferences);
    renderModel(model, sourceDescription || "");
    await AynAyn.saveLookup({ text: normalized, source: null });
  }

  function appendNote(text) {
    const note = document.createElement("p");
    note.className = "note-pill";
    note.textContent = text;
    notes.appendChild(note);
  }

  function renderParts(model) {
    partsFlow.innerHTML = "";
    for (const part of model.parts) {
      if (!part.isword) {
        const separator = document.createElement("span");
        separator.className = "part-separator";
        separator.textContent = part.trans;
        partsFlow.appendChild(separator);
        continue;
      }

      const button = document.createElement("button");
      button.className = "word-chip";
      button.type = "button";
      button.addEventListener("click", function () {
        runLookup(part.src, "Derived from word breakdown");
      });

      const transliterated = document.createElement("span");
      transliterated.className = "word-chip-main";
      transliterated.textContent = part.trans;
      button.appendChild(transliterated);

      if (part.trans !== part.src) {
        const source = document.createElement("span");
        source.className = "word-chip-sub";
        source.textContent = part.src;
        button.appendChild(source);
      }

      partsFlow.appendChild(button);
    }
  }

  function renderVariants(model) {
    variantList.innerHTML = "";
    const variantsToRender = model.variants.filter(function (variant) {
      return variant !== model.input;
    });

    if (!variantsToRender.length) {
      toggleHidden(variantsPanel, true);
      return;
    }

    toggleHidden(variantsPanel, false);
    for (const variant of variantsToRender) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "variant-chip";
      button.textContent = variant;
      button.addEventListener("click", function () {
        runLookup(variant, "Derived from search variants");
      });
      variantList.appendChild(button);
    }
  }

  function renderLinks(model) {
    linksPanel.innerHTML = "";
    for (const group of model.groups) {
      const card = document.createElement("section");
      card.className = "panel link-card";

      const header = document.createElement("div");
      header.className = "panel-header";

      const title = document.createElement("h2");
      title.textContent = group.title;
      header.appendChild(title);

      card.appendChild(header);

      const list = document.createElement("div");
      list.className = "link-list";

      for (const link of group.links) {
        const anchor = document.createElement("a");
        anchor.className = "link-item";
        anchor.href = link.url;
        anchor.target = "_blank";
        anchor.rel = "noreferrer";

        const linkTitle = document.createElement("span");
        linkTitle.className = "link-title";
        linkTitle.textContent = link.title;
        anchor.appendChild(linkTitle);

        const linkNote = document.createElement("span");
        linkNote.className = "link-note";
        linkNote.textContent = link.note;
        anchor.appendChild(linkNote);

        list.appendChild(anchor);
      }

      card.appendChild(list);
      linksPanel.appendChild(card);
    }
  }

  function renderModel(model, sourceDescription) {
    toggleHidden(summaryPanel, false);
    toggleHidden(partsPanel, false);
    scriptLabel.textContent = model.scriptLabel;
    originalText.textContent = model.input;
    originalText.dir = model.direction;
    transliterationText.textContent = model.transliteration;
    transliterationText.dir = model.direction;

    notes.innerHTML = "";
    if (sourceDescription) {
      appendNote(sourceDescription);
    }
    for (const noteText of model.notes) {
      appendNote(noteText);
    }

    renderParts(model);
    renderVariants(model);
    renderLinks(model);
    setStatus("Lookup ready.");
  }

  async function initialize() {
    preferences = await AynAyn.loadPreferences();

    lookupButton.addEventListener("click", function () {
      runLookup(lookupInput.value, "Manual lookup");
    });

    lookupInput.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        runLookup(lookupInput.value, "Manual lookup");
      }
    });

    clearButton.addEventListener("click", function () {
      lookupInput.value = "";
      clearResults();
      setStatus("Lookup cleared.");
      AynAyn.saveLookup({ text: "", source: null });
    });

    openOptionsButton.addEventListener("click", function () {
      AynAyn.openOptionsPage();
    });

    window.addEventListener("focus", async function () {
      preferences = await AynAyn.loadPreferences();
    });

    const lookup = await AynAyn.loadLookup();
    if (lookup && lookup.text) {
      await runLookup(
        lookup.text,
        lookup.source && lookup.source.title ? "From " + lookup.source.title : "Last captured lookup"
      );
    } else {
      clearResults();
      setStatus("Select text in a page or type it here to start a lookup.");
    }
  }

  initialize();
})();
