(function () {
  const form = document.getElementById("options-form");
  const tablist = document.getElementById("options-tablist");
  const panelsRoot = document.getElementById("options-panels");
  const saveButton = document.getElementById("save-button");
  const resetButton = document.getElementById("reset-button");
  const saveStatus = document.getElementById("save-status");

  const TABS = [
    {
      id: "translation",
      label: "Translation",
      groups: [
        {
          title: "Translate to",
          items: [
            { id: "translateToHebrew", label: "Hebrew", description: "Include Hebrew translation targets." },
            { id: "translateToArabic", label: "Arabic", description: "Include Arabic translation targets." },
            { id: "translateToAmharic", label: "Amharic", description: "Include Amharic translation targets." },
            { id: "translateToJapanese", label: "Japanese", description: "Include Japanese translation targets." },
            { id: "translateToSpanish", label: "Spanish", description: "Include Spanish translation targets." },
            { id: "translateToPortuguese", label: "Portuguese", description: "Include Portuguese translation targets." },
            { id: "translateToPolish", label: "Polish", description: "Include Polish translation targets." },
            { id: "translateToMaltese", label: "Maltese", description: "Include Maltese translation targets." }
          ]
        }
      ]
    },
    {
      id: "search",
      label: "Search",
      groups: [
        {
          title: "General purpose",
          items: [
            {
              id: "google_search",
              label: "Google Search",
              description: "Show a direct web search for the active query."
            },
            {
              id: "google_books",
              label: "Google Books",
              description: "Show a books-only search for the active query."
            },
            {
              id: "wolframalpha",
              label: "WolframAlpha",
              description: "Include a computational lookup link for the active query."
            }
          ]
        },
        {
          title: "Language and Russian sources",
          items: [
            {
              id: "russianDicts",
              label: "Russian / Yandex links",
              description: "Enable Russian translation targets and Yandex search where relevant."
            }
          ]
        }
      ]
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
            { id: "wiki_es", label: "Spanish", description: "Include Spanish Wikipedia links." },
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
      panel.classList.toggle("is-active", panel.getAttribute("data-panel-id") === tabId);
    }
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
      const label = document.createElement("label");
      label.className = "option-item";
      label.htmlFor = item.id;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = item.id;
      checkbox.name = item.id;
      label.appendChild(checkbox);

      const copy = document.createElement("span");
      copy.className = "option-copy";

      const optionTitle = document.createElement("span");
      optionTitle.className = "option-title";
      optionTitle.textContent = item.label;
      copy.appendChild(optionTitle);

      const optionDescription = document.createElement("span");
      optionDescription.className = "option-description";
      optionDescription.textContent = item.description;
      copy.appendChild(optionDescription);

      label.appendChild(copy);
      list.appendChild(label);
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

  function buildPanel(tab, active) {
    const wrapper = document.createElement("section");
    wrapper.className = "tab-panel" + (active ? " is-active" : "");
    wrapper.setAttribute("data-panel-id", tab.id);
    wrapper.setAttribute("role", "tabpanel");

    const grid = document.createElement("div");
    grid.className = "options-grid" + (tab.layout === "stacked" ? " options-grid--stacked" : "");

    for (const group of tab.groups) {
      grid.appendChild(buildGroup(group));
    }

    wrapper.appendChild(grid);
    return wrapper;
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

  async function initialize() {
    if (window !== window.top) {
      document.body.classList.add("embedded-view");
    }

    renderForm();
    activateTab(TABS[0].id);
    applyPreferences(await AynAyn.loadPreferences());
    setStatus("Options loaded.");

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      saveButton.disabled = true;
      try {
        const saved = await AynAyn.savePreferences(readForm());
        applyPreferences(saved);
        setStatus("Options saved.");
      } finally {
        saveButton.disabled = false;
      }
    });

    resetButton.addEventListener("click", async function () {
      const defaults = AynAyn.cloneDefaults();
      applyPreferences(defaults);
      await AynAyn.savePreferences(defaults);
      setStatus("Defaults restored.");
    });
  }

  initialize();
})();
