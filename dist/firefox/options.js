(function () {
  const form = document.getElementById("options-form");
  const tablist = document.getElementById("options-tablist");
  const panelsRoot = document.getElementById("options-panels");
  const saveButton = document.getElementById("save-button");
  const resetButton = document.getElementById("reset-button");
  const saveStatus = document.getElementById("save-status");
  const pageTitle = document.querySelector(".window-title");

  let savedPreferences = AynAyn.cloneDefaults();

  const LEGACY_SEARCH_SUBTABS = [
    {
      id: "gp",
      label: "GP",
      items: [
        { id: "answers_com", label: "Answers.com" },
        { id: "wolframalpha", label: "WolframAlpha" },
        { id: "google_books", label: "Google Books" },
        { id: "google_search", label: "Google Search" },
        { id: "yandex_search_cyr", label: "Yandex Search (Cyrillic)" },
        { id: "yandex_search", label: "Yandex Search (any language)" },
        { id: "ask", label: "Ask.com" }
      ]
    },
    {
      id: "lang",
      label: "Lang",
      items: [
        { id: "thesaurus", label: "Free Online Thesaurus" },
        { id: "etymonline", label: "Etymonline" },
        { id: "etymolog", label: "etymolog.ruslang.ru" },
        { id: "urbandictionary", label: "Urban Dictionary" },
        { id: "eng_phraseology_rus", label: "http://dictionary.statme.ru/" }
      ]
    },
    {
      id: "bio",
      label: "Bio",
      items: [
        { id: "eolife", label: "Encyclopedia of Life" },
        { id: "wikiSpecies", label: "Wiki Species" }
      ]
    },
    {
      id: "heb-isr",
      label: "Heb/Isr",
      items: [
        { id: "mima", label: "פירושים לשירים ישראלים" },
        { id: "daat", label: "דעת -- אנציקלופדיה יהודית" },
        { id: "ehe", label: "ЭЕЭ" },
        { id: "kitzur", label: "קיצור" }
      ]
    },
    {
      id: "social",
      label: "Social",
      items: [
        { id: "twitter", label: "Twitter" }
      ]
    },
    {
      id: "lyrics",
      label: "Lyrics",
      items: [
        { id: "lyricsWikia", label: "lyrics.wikia.com" }
      ]
    },
    {
      id: "funny",
      label: "Funny",
      items: [
        { id: "lurkmore", label: "Lurkmore (rus)" }
      ]
    },
    {
      id: "enc-as",
      label: "Enc-as",
      items: [
        { id: "britannica", label: "Britannica" },
        { id: "krugosvet", label: "Кругосвет" },
        { id: "wikiznanie", label: "ВикиЗнание" }
      ]
    }
  ];

  const LEGACY_TRANSLATION_SOURCE_ITEMS = [
    { id: "translateFromArabic", label: "Arabic" },
    { id: "translateFromEnglish", label: "English" },
    { id: "translateFromYiddish", label: "Yiddish" },
    { id: "translateFromSpanish", label: "Spanish" },
    { id: "translateFromLadino", label: "Ladino" },
    { id: "translateFromMaltese", label: "Maltese" },
    { id: "translatePersian", label: "Persian" },
    { id: "translateFromPolish", label: "Polish" },
    { id: "translateFromPortuguese", label: "Portuguese" },
    { id: "turkish", label: "Turkish" }
  ];

  const LEGACY_TRANSLATION_TARGET_ITEMS = [
    { id: "translateToAmharic", label: "Amharic" },
    { id: "translateToAramaic", label: "Aramaic" },
    { id: "translateToArabic", label: "Arabic" },
    { id: "translateToEnglish", label: "English" },
    { id: "translateToHebrew", label: "Hebrew" },
    { id: "translateToJapanese", label: "Japanese" },
    { id: "translateToMaltese", label: "Maltese" },
    { id: "translateToSpanish", label: "Spanish" },
    { id: "translateToPortuguese", label: "Portuguese" },
    { id: "translateToPolish", label: "Polish" },
    { id: "russianDicts", label: "Russian" }
  ];

  const LEGACY_TRANSLATION_COMPATIBILITY_ITEMS = [
    { id: "translateSyriacAsHebrew", label: "Translate Syriac with Hebrew dictionaries" },
    { id: "translateHebrewAsSyriac", label: "Translate Hebrew text with Syriac dictionaries" },
    { id: "translatePhoenicianAsHebrew", label: "Translate Phoenician with Hebrew dictionaries" }
  ];

  const TABS = [
    {
      id: "translation",
      label: "Translation",
      kind: "legacy-translation"
    },
    {
      id: "search",
      label: "Search",
      kind: "legacy-search"
    },
    {
      id: "wiki",
      label: "Wiki",
      groups: [
        {
          title: "Wikipedia",
          items: [
            { id: "wiki_en", label: "English", description: "Include English Wikipedia links." },
            { id: "wiki_he", label: "Hebrew", description: "Include Hebrew Wikipedia links." },
            { id: "wiki_ru", label: "Russian", description: "Include Russian Wikipedia links." },
            { id: "wiki_ar", label: "Arabic", description: "Include Arabic Wikipedia links." },
            { id: "wiki_am", label: "Amharic", description: "Include Amharic Wikipedia links." },
            { id: "wiki_syr", label: "Syriac", description: "Include Syriac Wikipedia links." },
            { id: "wiki_lad", label: "Ladino", description: "Include Ladino Wikipedia links." },
            { id: "wiki_es", label: "Spanish", description: "Include Spanish Wikipedia links." },
            { id: "wiki_mt", label: "Maltese", description: "Include Maltese Wikipedia links." },
            { id: "wiki_pt", label: "Portuguese", description: "Include Portuguese Wikipedia links." },
            { id: "wiki_pl", label: "Polish", description: "Include Polish Wikipedia links." },
            { id: "wiki_ja", label: "Japanese", description: "Include Japanese Wikipedia links." }
          ]
        },
        {
          title: "Wikisource",
          items: [
            { id: "wiki_src_en", label: "English", description: "Include English Wikisource links." },
            { id: "wiki_src_he", label: "Hebrew", description: "Include Hebrew Wikisource links." },
            { id: "wiki_src_ru", label: "Russian", description: "Include Russian Wikisource links." },
            { id: "wiki_src_ar", label: "Arabic", description: "Include Arabic Wikisource links." },
            { id: "wiki_src_am", label: "Amharic", description: "Include Amharic Wikisource links." },
            { id: "wiki_src_es", label: "Spanish", description: "Include Spanish Wikisource links." },
            { id: "wiki_src_pt", label: "Portuguese", description: "Include Portuguese Wikisource links." },
            { id: "wiki_src_pl", label: "Polish", description: "Include Polish Wikisource links." },
            { id: "wiki_src_ja", label: "Japanese", description: "Include Japanese Wikisource links." }
          ]
        },
        {
          title: "Wikiquote",
          items: [
            { id: "wiki_qt_en", label: "English", description: "Include English Wikiquote links." },
            { id: "wiki_qt_he", label: "Hebrew", description: "Include Hebrew Wikiquote links." },
            { id: "wiki_qt_ru", label: "Russian", description: "Include Russian Wikiquote links." },
            { id: "wiki_qt_ar", label: "Arabic", description: "Include Arabic Wikiquote links." },
            { id: "wiki_qt_am", label: "Amharic", description: "Include Amharic Wikiquote links." },
            { id: "wiki_qt_es", label: "Spanish", description: "Include Spanish Wikiquote links." },
            { id: "wiki_qt_pt", label: "Portuguese", description: "Include Portuguese Wikiquote links." },
            { id: "wiki_qt_pl", label: "Polish", description: "Include Polish Wikiquote links." },
            { id: "wiki_qt_ja", label: "Japanese", description: "Include Japanese Wikiquote links." }
          ]
        },
        {
          title: "Wikivoyage",
          items: [
            { id: "wiki_t_en", label: "English", description: "Include English Wikivoyage links." },
            { id: "wiki_t_he", label: "Hebrew", description: "Include Hebrew Wikivoyage links." },
            { id: "wiki_t_ru", label: "Russian", description: "Include Russian Wikivoyage links." },
            { id: "wiki_t_ar", label: "Arabic", description: "Include Arabic Wikivoyage links." },
            { id: "wiki_t_es", label: "Spanish", description: "Include Spanish Wikivoyage links." },
            { id: "wiki_t_pt", label: "Portuguese", description: "Include Portuguese Wikivoyage links." },
            { id: "wiki_t_pl", label: "Polish", description: "Include Polish Wikivoyage links." },
            { id: "wiki_t_ja", label: "Japanese", description: "Include Japanese Wikivoyage links." }
          ]
        }
      ]
    },
    {
      id: "other",
      label: "Other",
      layout: "stacked",
      groups: [
        {
          title: "General",
          items: [
            {
              id: "replaceShadda",
              label: "Replace Shadda with the Consonant Duplication",
              description: "Keeps the classic transliteration behavior for doubled consonants."
            },
            {
              id: "dontUseSofiyot",
              label: "Don't use sofit form if it disturbs to read the niqud",
              description: "Matches the old option for final Hebrew letter forms when niqqud is present."
            },
            {
              id: "translate",
              label: "Translate w/online translation services",
              description: "Turns the lower online-service pane on or off for new lookups."
            },
            {
              id: "showUnicode",
              label: "Show unicode info (debug)",
              description: "Adds a compact Unicode code-point note to the result window."
            }
          ]
        },
        {
          title: "Advertising",
          items: [
            {
              id: "blockAds",
              label: "Don't show the Advertising",
              description: "Kept for compatibility with the old XUL preferences window."
            }
          ],
          note: "(if the advertising is disabled you don't see also early notifications about found bugs and fixes sent by the Add-On developer)"
        }
      ]
    }
  ];

  function setStatus(message) {
    saveStatus.textContent = message;
  }

  function activateTab(tabId) {
    const buttons = tablist.querySelectorAll("[data-tab-target]");
    const panels = panelsRoot.querySelectorAll("[data-panel-id]");

    for (const button of buttons) {
      const active = button.getAttribute("data-tab-target") === tabId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    }

    for (const panel of panels) {
      const active = panel.getAttribute("data-panel-id") === tabId;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    }
  }

  function buildStandardOption(item) {
    const label = document.createElement("label");
    label.className = "option-item";
    label.htmlFor = item.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = item.id;
    checkbox.name = item.id;
    checkbox.disabled = Boolean(item.disabled);
    if (item.disabledReason) {
      checkbox.title = item.disabledReason;
      label.title = item.disabledReason;
      label.classList.add("option-item--disabled");
    }
    label.appendChild(checkbox);

    const copy = document.createElement("span");
    copy.className = "option-copy";

    const optionTitle = document.createElement("span");
    optionTitle.className = "option-title";
    optionTitle.textContent = item.label;
    copy.appendChild(optionTitle);

    if (item.description) {
      const optionDescription = document.createElement("span");
      optionDescription.className = "option-description";
      optionDescription.textContent = item.description;
      copy.appendChild(optionDescription);
    }

    label.appendChild(copy);
    return label;
  }

  function buildGroup(group) {
    const wrapper = document.createElement("section");
    wrapper.className = "option-group";

    const title = document.createElement("h2");
    title.textContent = group.title;
    wrapper.appendChild(title);

    if (group.note) {
      const note = document.createElement("p");
      note.className = "option-note";
      note.textContent = group.note;
      wrapper.appendChild(note);
    }

    if (!group.items || !group.items.length) {
      return wrapper;
    }

    const list = document.createElement("div");
    list.className = "option-list";

    for (const item of group.items) {
      list.appendChild(buildStandardOption(item));
    }

    wrapper.appendChild(list);
    return wrapper;
  }

  function buildTab(tab, active) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tab-button" + (active ? " is-active" : "");
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", active ? "true" : "false");
    button.setAttribute("data-tab-target", tab.id);
    button.textContent = tab.label;
    button.addEventListener("click", function () {
      activateTab(tab.id);
    });
    return button;
  }

  function buildStandardPanel(tab, active) {
    const wrapper = document.createElement("section");
    wrapper.className = "tab-panel" + (active ? " is-active" : "");
    wrapper.setAttribute("data-panel-id", tab.id);
    wrapper.setAttribute("role", "tabpanel");
    wrapper.hidden = !active;

    const grid = document.createElement("div");
    grid.className = "options-grid" + (tab.layout === "stacked" ? " options-grid--stacked" : "");

    for (const group of tab.groups) {
      grid.appendChild(buildGroup(group));
    }

    wrapper.appendChild(grid);
    return wrapper;
  }

  function buildLegacySearchOption(item) {
    const row = document.createElement("label");
    row.className = "legacy-search-item";
    row.htmlFor = item.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = item.id;
    checkbox.name = item.id;
    row.appendChild(checkbox);

    const copy = document.createElement("span");
    copy.className = "legacy-search-label";
    copy.textContent = item.label;
    row.appendChild(copy);

    return row;
  }

  function buildLegacyTranslationOption(item) {
    const row = document.createElement("label");
    row.className = "legacy-translation-item";
    row.htmlFor = item.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = item.id;
    checkbox.name = item.id;
    row.appendChild(checkbox);

    const copy = document.createElement("span");
    copy.className = "legacy-translation-label";
    copy.textContent = item.label;
    row.appendChild(copy);

    return row;
  }

  function buildLegacyTranslationGroup(titleText, items) {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "legacy-translation-group";

    const title = document.createElement("legend");
    title.textContent = titleText;
    fieldset.appendChild(title);

    const list = document.createElement("div");
    list.className = "legacy-translation-list";

    for (const item of items) {
      list.appendChild(buildLegacyTranslationOption(item));
    }

    fieldset.appendChild(list);
    return fieldset;
  }

  function buildLegacyTranslationPanel(tab, active) {
    const wrapper = document.createElement("section");
    wrapper.className = "tab-panel legacy-translation-tab-panel" + (active ? " is-active" : "");
    wrapper.setAttribute("data-panel-id", tab.id);
    wrapper.setAttribute("role", "tabpanel");
    wrapper.hidden = !active;

    const shell = document.createElement("div");
    shell.className = "legacy-translation-shell";

    const columns = document.createElement("div");
    columns.className = "legacy-translation-columns";
    columns.appendChild(buildLegacyTranslationGroup("Force translation from", LEGACY_TRANSLATION_SOURCE_ITEMS));
    columns.appendChild(buildLegacyTranslationGroup("Translate to", LEGACY_TRANSLATION_TARGET_ITEMS));
    shell.appendChild(columns);

    const bottom = document.createElement("div");
    bottom.className = "legacy-translation-bottom";
    bottom.appendChild(
      buildLegacyTranslationGroup("", LEGACY_TRANSLATION_COMPATIBILITY_ITEMS.slice(0, 2))
    );
    bottom.appendChild(
      buildLegacyTranslationGroup("", LEGACY_TRANSLATION_COMPATIBILITY_ITEMS.slice(2))
    );
    shell.appendChild(bottom);

    wrapper.appendChild(shell);
    return wrapper;
  }

  function buildLegacySearchPanel(tab, active) {
    const wrapper = document.createElement("section");
    wrapper.className = "tab-panel legacy-search-tab-panel" + (active ? " is-active" : "");
    wrapper.setAttribute("data-panel-id", tab.id);
    wrapper.setAttribute("role", "tabpanel");
    wrapper.hidden = !active;

    const shell = document.createElement("div");
    shell.className = "legacy-search-shell";

    const subtabs = document.createElement("div");
    subtabs.className = "legacy-search-subtabs";
    subtabs.setAttribute("role", "tablist");
    subtabs.setAttribute("aria-orientation", "vertical");

    const panels = document.createElement("div");
    panels.className = "legacy-search-panels";

    function activateSearchSubtab(subtabId) {
      for (const button of subtabs.querySelectorAll("[data-search-tab-target]")) {
        const activeSubtab = button.getAttribute("data-search-tab-target") === subtabId;
        button.classList.toggle("is-active", activeSubtab);
        button.setAttribute("aria-selected", activeSubtab ? "true" : "false");
      }

      for (const panel of panels.querySelectorAll("[data-search-panel-id]")) {
        const activePanel = panel.getAttribute("data-search-panel-id") === subtabId;
        panel.classList.toggle("is-active", activePanel);
        panel.hidden = !activePanel;
      }
    }

    for (let index = 0; index < LEGACY_SEARCH_SUBTABS.length; index += 1) {
      const subtab = LEGACY_SEARCH_SUBTABS[index];
      const selected = index === 0;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "legacy-search-subtab" + (selected ? " is-active" : "");
      button.textContent = subtab.label;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", selected ? "true" : "false");
      button.setAttribute("data-search-tab-target", subtab.id);
      button.addEventListener("click", function () {
        activateSearchSubtab(subtab.id);
      });
      subtabs.appendChild(button);

      const panel = document.createElement("section");
      panel.className = "legacy-search-subpanel" + (selected ? " is-active" : "");
      panel.setAttribute("data-search-panel-id", subtab.id);
      panel.hidden = !selected;

      const list = document.createElement("div");
      list.className = "legacy-search-list";

      for (const item of subtab.items) {
        list.appendChild(buildLegacySearchOption(item));
      }

      panel.appendChild(list);
      panels.appendChild(panel);
    }

    shell.appendChild(subtabs);
    shell.appendChild(panels);
    wrapper.appendChild(shell);
    return wrapper;
  }

  function buildPanel(tab, active) {
    if (tab.kind === "legacy-translation") {
      return buildLegacyTranslationPanel(tab, active);
    }

    if (tab.kind === "legacy-search") {
      return buildLegacySearchPanel(tab, active);
    }

    return buildStandardPanel(tab, active);
  }

  function renderForm() {
    tablist.innerHTML = "";
    panelsRoot.innerHTML = "";

    for (let index = 0; index < TABS.length; index += 1) {
      const tab = TABS[index];
      const active = index === 0;
      tablist.appendChild(buildTab(tab, active));
      panelsRoot.appendChild(buildPanel(tab, active));
    }
  }

  function readForm() {
    const values = {};
    for (const key of Object.keys(AynAyn.DEFAULT_PREFERENCES)) {
      const field = form.elements.namedItem(key);
      if (field && field.type === "checkbox") {
        values[key] = field.checked;
      }
    }
    return values;
  }

  function applyPreferences(preferences) {
    for (const key of Object.keys(AynAyn.DEFAULT_PREFERENCES)) {
      const field = form.elements.namedItem(key);
      if (field && field.type === "checkbox") {
        field.checked = Boolean(preferences[key]);
      }
    }
  }

  function notifyEmbeddedOptionsAccepted() {
    if (window === window.top || !window.parent || !window.parent.postMessage) {
      return;
    }

    window.parent.postMessage({ type: "aynayn-options-accepted" }, "*");
  }

  async function initialize() {
    const embedded = window !== window.top;

    if (embedded) {
      document.body.classList.add("embedded-view");
      if (pageTitle) {
        pageTitle.textContent = "Options";
      }
      saveButton.textContent = "OK";
      resetButton.textContent = "Cancel";
    }

    renderForm();
    activateTab(TABS[0].id);
    savedPreferences = await AynAyn.loadPreferences();
    applyPreferences(savedPreferences);
    setStatus("Options loaded.");

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      saveButton.disabled = true;
      try {
        const saved = await AynAyn.savePreferences(readForm());
        savedPreferences = saved;
        applyPreferences(saved);
        setStatus("Options saved.");
        notifyEmbeddedOptionsAccepted();
      } finally {
        saveButton.disabled = false;
      }
    });

    resetButton.addEventListener("click", async function () {
      if (embedded) {
        applyPreferences(savedPreferences);
        setStatus("Changes discarded.");
        return;
      }

      const defaults = AynAyn.cloneDefaults();
      applyPreferences(defaults);
      await AynAyn.savePreferences(defaults);
      setStatus("Defaults restored.");
    });
  }

  initialize();
})();
