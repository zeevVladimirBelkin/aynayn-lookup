(function () {
  const form = document.getElementById("options-form");
  const saveButton = document.getElementById("save-button");
  const resetButton = document.getElementById("reset-button");
  const saveStatus = document.getElementById("save-status");

  const SECTIONS = [
    {
      title: "Transliteration",
      items: [
        {
          id: "replaceShadda",
          label: "Expand shadda in transliteration",
          description: "Keeps the old transliteration preference for doubled consonants."
        },
        {
          id: "dontUseSofiyot",
          label: "Avoid final Hebrew forms when niqqud is present",
          description: "Matches the legacy option for how final Hebrew letters are emitted."
        }
      ]
    },
    {
      title: "Quick Links",
      items: [
        {
          id: "google_search",
          label: "Google Search",
          description: "Show a direct search link for the current query."
        },
        {
          id: "google_books",
          label: "Google Books",
          description: "Show a books-only search link for the current query."
        },
        {
          id: "wolframalpha",
          label: "WolframAlpha",
          description: "Include a WolframAlpha link for the active query."
        },
        {
          id: "russianDicts",
          label: "Russian / Yandex links",
          description: "Enable Russian translation targets and Yandex search links."
        }
      ]
    },
    {
      title: "Translation Targets",
      items: [
        { id: "translateToHebrew", label: "Hebrew", description: "Show Google Translate links that target Hebrew." },
        { id: "translateToArabic", label: "Arabic", description: "Show Google Translate links that target Arabic." },
        { id: "translateToAmharic", label: "Amharic", description: "Show Google Translate links that target Amharic." },
        { id: "translateToJapanese", label: "Japanese", description: "Show Google Translate links that target Japanese." },
        { id: "translateToSpanish", label: "Spanish", description: "Show Google Translate links that target Spanish." },
        { id: "translateToPortuguese", label: "Portuguese", description: "Show Google Translate links that target Portuguese." },
        { id: "translateToPolish", label: "Polish", description: "Show Google Translate links that target Polish." },
        { id: "translateToMaltese", label: "Maltese", description: "Show Google Translate links that target Maltese." }
      ]
    },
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
  ];

  function setStatus(message) {
    saveStatus.textContent = message;
  }

  function buildSection(section) {
    const wrapper = document.createElement("section");
    wrapper.className = "panel";

    const header = document.createElement("div");
    header.className = "panel-header";
    const title = document.createElement("h2");
    title.textContent = section.title;
    header.appendChild(title);
    wrapper.appendChild(header);

    const list = document.createElement("div");
    list.className = "option-list";

    for (const item of section.items) {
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

  function renderForm() {
    form.innerHTML = "";
    for (const section of SECTIONS) {
      form.appendChild(buildSection(section));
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
    renderForm();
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
