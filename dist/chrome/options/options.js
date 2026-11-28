/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { AynAyn } from "../common-module.js";
import { normalizeTashkeelMode } from "../lex/tashkeel/modes.js";
import { ETHIOPIC_VOWEL_OPTION, ETHIOPIC_PRONUNCIATION_OPTION } from "../lex/lat/script-options.js";
import { SANSKRIT_READING_PARAMETERS, SANSKRIT_READING_PREFERENCE_IDS, SANSKRIT_READING_PRESETS, sanskritReadingMode, sanskritReadingProfileFromPreferences } from "../lex/lat/sanskrit-reading.js";
import {
  TABS, LEGACY_SEARCH_SUBTABS, LEGACY_TRANSLATION_SOURCE_ITEMS, LEGACY_TRANSLATION_TARGET_ITEMS, LEGACY_TRANSLATION_COMPATIBILITY_ITEMS,
  LIVING_ARABIC_SUBOPTION_IDS, CDSL_SUBOPTION_IDS, HAWRAMANI_DICTIONARY_OPTIONS, HAWRAMANI_SUBOPTION_IDS,
  SMART_LATIN_OPTION, GOOGLE_TRANSLATE_OPTION, DEVANAGARI_LOOKUP_GROUP, SANSKRIT_RESET_ACTION
} from "./schema.js";

(function () {
  const form = document.getElementById("options-form");
  const tablist = document.getElementById("options-tablist");
  const panelsRoot = document.getElementById("options-panels");
  const optionsFooter = document.querySelector(".window-footer");
  const resetButton = document.getElementById("reset-button");
  const saveStatus = document.getElementById("save-status");
  const toolbarTogglePreferences = ["translate", "restoreArabicSourceHarakat"];
  const pendingToggleSaves = new Map();

  let savedPreferences = AynAyn.cloneDefaults();
  let saveQueue = Promise.resolve();
  let latestSaveRequest = 0;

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

  function buildSelectOption(item) {
    const label = document.createElement("label");
    label.className = "option-item option-item--select";
    label.htmlFor = item.id;

    const copy = document.createElement("span");
    copy.className = "option-copy";

    const optionTitle = document.createElement("span");
    optionTitle.className = "option-title";
    optionTitle.textContent = item.label;
    copy.appendChild(optionTitle);

    const select = document.createElement("select");
    select.id = item.id;
    select.name = item.id;
    const choices = item.options ?? [];
    const hasChoiceDescriptions = choices.some(option => option.description);
    let optionDescription;
    if (item.description || hasChoiceDescriptions) {
      optionDescription = document.createElement("span");
      optionDescription.className = "option-description";
      optionDescription.id = item.id + "-description";
      if (hasChoiceDescriptions) {
        optionDescription.setAttribute("data-select-description", "");
        optionDescription.setAttribute("aria-live", "polite");
      } else {
        optionDescription.textContent = item.description;
        copy.appendChild(optionDescription);
      }
      optionTitle.id = item.id + "-label";
      select.setAttribute("aria-labelledby", optionTitle.id);
      select.setAttribute("aria-describedby", optionDescription.id);
    }
    select.disabled = Boolean(item.disabled);
    if (item.disabledReason) {
      select.title = item.disabledReason;
      label.title = item.disabledReason;
      label.classList.add("option-item--disabled");
    }

    for (const optionDefinition of choices) {
      const option = document.createElement("option");
      option.value = optionDefinition.value;
      option.textContent = optionDefinition.label;
      if (optionDefinition.description) option.dataset.description = optionDefinition.description;
      select.appendChild(option);
    }

    label.appendChild(copy);
    label.appendChild(select);
    if (hasChoiceDescriptions) {
      label.appendChild(optionDescription);
      syncSelectDescription(select);
      select.addEventListener("change", () => syncSelectDescription(select));
    }
    const control = withOptionReferences(label, item);
    if (item.id === "translitTarget") {
      const row = document.createElement("div");
      row.className = "translit-target-row";
      row.appendChild(control);
      row.appendChild(buildStandardOption(SMART_LATIN_OPTION));
      return row;
    }
    return control;
  }

  function syncSelectDescription(select) {
    const description = select.nextElementSibling;
    if (description?.hasAttribute("data-select-description")) {
      description.textContent = select.selectedOptions[0]?.dataset.description ?? "";
    }
  }

  function withOptionReferences(control, item) {
    if (!item.references?.length) return control;
    // Keep links outside the label so they can be opened without changing the setting.
    const wrapper = document.createElement("div");
    wrapper.className = "option-with-references";
    wrapper.appendChild(control);
    const references = document.createElement("ul");
    references.className = "option-references";
    references.id = item.id + "-references";
    for (const reference of item.references) {
      const entry = document.createElement("li");
      const link = document.createElement("a");
      link.href = reference.url;
      link.textContent = reference.title;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      entry.appendChild(link);
      references.appendChild(entry);
    }
    wrapper.appendChild(references);
    return wrapper;
  }

  function buildStandardOption(item) {
    if (item.kind === "details") {
      const details = document.createElement("details");
      details.id = item.id;
      details.className = "option-reading-details";
      const summary = document.createElement("summary");
      summary.textContent = item.label;
      details.appendChild(summary);
      if (item.description) {
        const note = document.createElement("p");
        note.className = "option-note";
        note.textContent = item.description;
        details.appendChild(note);
      }
      for (const option of item.items || []) details.appendChild(buildStandardOption(option));
      if (item.id === "sanskrit-reading-options") {
        details.open = true;
        const reset = document.createElement("button");
        reset.type = "button";
        reset.id = SANSKRIT_RESET_ACTION.id;
        reset.textContent = SANSKRIT_RESET_ACTION.label;
        reset.addEventListener("click", function () {
          const preferences = readForm();
          for (const id of SANSKRIT_READING_PREFERENCE_IDS) {
            preferences[id] = AynAyn.DEFAULT_PREFERENCES[id];
          }
          applyPreferences(preferences);
          queuePreferenceSave(preferences, {
            saving: "Saving options...",
            saved: "Custom Sanskrit reading parameters reset."
          });
        });
        details.appendChild(reset);
      }
      const references = document.createElement("ul");
      references.className = "option-references";
      for (const reference of item.references || []) {
        const entry = document.createElement("li"), link = document.createElement("a");
        link.href = reference.url;
        link.textContent = reference.title;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        entry.appendChild(link);
        references.appendChild(entry);
      }
      if (references.children.length) details.appendChild(references);
      return details;
    }
    if (item.suboptions) {
      const wrapper = document.createElement("div");
      wrapper.className = "option-with-suboptions";
      wrapper.appendChild(buildStandardOption({ ...item, suboptions: null }));
      const group = document.createElement("fieldset");
      group.className = "option-suboptions";
      const groupLabel = item.suboptionsLabel ?? "Language and output";
      if (groupLabel) {
        const legend = document.createElement("legend");
        legend.textContent = groupLabel;
        group.appendChild(legend);
      } else {
        group.setAttribute("aria-label", item.label);
      }
      for (const option of item.suboptions) group.appendChild(buildStandardOption(option));
      wrapper.appendChild(group);
      return wrapper;
    }
    if (item.kind === "select") {
      return buildSelectOption(item);
    }

    const label = document.createElement("label");
    label.className = "option-item" + (item.suboption ? " option-item--suboption" : "");
    label.htmlFor = item.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = item.id;
    checkbox.name = item.id;
    checkbox.disabled = Boolean(item.disabled);
    if (item.tooltip) {
      checkbox.title = item.tooltip;
      label.title = item.tooltip;
    }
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

    if (item.standard) {
      copy.classList.add("option-copy--standard");
      const standard = document.createElement("span");
      standard.className = "option-standard";
      standard.textContent = item.standard;
      copy.appendChild(standard);
    }
    label.appendChild(copy);
    return withOptionReferences(label, item);
  }

  function buildSubtabGroup(group) {
    const wrapper = document.createElement("section");
    wrapper.className = "option-group option-group--subtabs";
    const tabs = document.createElement("div");
    tabs.className = "tab-strip options-subtablist";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", group.label);

    const panels = document.createElement("div");
    panels.className = "options-subpanels";
    const buttons = [];

    function activateSubtab(index) {
      buttons.forEach(function (button, buttonIndex) {
        const selected = buttonIndex === index;
        button.classList.toggle("is-active", selected);
        button.setAttribute("aria-selected", selected ? "true" : "false");
        button.tabIndex = selected ? 0 : -1;
        panels.children[buttonIndex].hidden = !selected;
      });
    }

    group.subtabs.forEach(function (subtab, index) {
      const button = document.createElement("button");
      const panel = document.createElement("section");
      button.type = "button";
      button.id = group.id + "-" + subtab.id + "-tab";
      button.className = "tab-button";
      button.textContent = subtab.label;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", group.id + "-" + subtab.id + "-panel");
      button.setAttribute("data-option-subtab-target", subtab.id);
      button.addEventListener("click", function () {
        activateSubtab(index);
      });
      button.addEventListener("keydown", function (event) {
        let targetIndex;
        if (event.key === "ArrowRight") targetIndex = (index + 1) % buttons.length;
        else if (event.key === "ArrowLeft") targetIndex = (index + buttons.length - 1) % buttons.length;
        else if (event.key === "Home") targetIndex = 0;
        else if (event.key === "End") targetIndex = buttons.length - 1;
        else return;
        event.preventDefault();
        activateSubtab(targetIndex);
        buttons[targetIndex].focus();
      });
      buttons.push(button);
      tabs.appendChild(button);

      panel.id = button.getAttribute("aria-controls");
      panel.className = "options-subpanel";
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", button.id);
      panel.setAttribute("data-option-subpanel-id", subtab.id);
      panel.tabIndex = 0;
      if (subtab.header) {
        const header = document.createElement("div");
        header.innerHTML = subtab.header;
        panel.appendChild(header);
      }
      if (subtab.note) {
        const note = document.createElement("p");
        note.className = "option-note";
        note.textContent = subtab.note;
        panel.appendChild(note);
      }
      const list = document.createElement("div");
      list.className = "option-list";
      for (const item of subtab.items) list.appendChild(buildStandardOption(item));
      panel.appendChild(list);
      panels.appendChild(panel);
    });

    activateSubtab(0);
    wrapper.appendChild(tabs);
    wrapper.appendChild(panels);
    return wrapper;
  }

  function buildGroup(group) {
    if (group.subtabs) return buildSubtabGroup(group);
    const wrapper = document.createElement("section");
    wrapper.className = "option-group";

    if (group.header) {
      const header = document.createElement("div");
      header.className = "option-group-header";
      header.innerHTML = group.header;
      wrapper.appendChild(header);
    }

    if (group.title) {
      const title = document.createElement("h2");
      title.textContent = group.title;
      wrapper.appendChild(title);
    }

    if (group.note) {
      const note = document.createElement("p");
      note.className = "option-note";
      note.textContent = group.note;
      wrapper.appendChild(note);
    }

    if (group.items && group.items.length) {
      const list = document.createElement("div");
      list.className = "option-list";

      for (const item of group.items) {
        list.appendChild(buildStandardOption(item));
      }

      wrapper.appendChild(list);
    }

    if (group.action === "reset" && resetButton) {
      const actions = document.createElement("div");
      actions.className = "option-actions";
      actions.appendChild(resetButton);
      wrapper.appendChild(actions);
    }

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

    if (tab.header) {
      const headerDiv = document.createElement("div");
      headerDiv.className = "tab-header";
      headerDiv.innerHTML = tab.header;
      wrapper.appendChild(headerDiv);
    }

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
    if (item.tooltip) {
      row.title = item.tooltip;
      checkbox.title = item.tooltip;
    }
    row.appendChild(checkbox);

    const copy = document.createElement("span");
    copy.className = "legacy-search-label";
    copy.textContent = item.label;
    row.appendChild(copy);

    if (item.subgroups) {
      const group = document.createElement("fieldset");
      group.className = "legacy-search-option-group";
      group.classList.add("legacy-search-option-group--living-arabic");

      const title = document.createElement("legend");
      title.classList.add("legacy-search-option-group-title");
      title.appendChild(row);
      group.appendChild(title);

      const subgroups = document.createElement("div");
      subgroups.className = "legacy-search-checkbox-subgroups";
      for (const subgroup of item.subgroups) {
        const fieldset = document.createElement("fieldset");
        fieldset.className = "legacy-search-checkbox-subgroup";
        if (subgroup.columns) {
          fieldset.classList.add("legacy-search-checkbox-subgroup--columns");
        }

        const legend = document.createElement("legend");
        legend.textContent = subgroup.label;
        fieldset.appendChild(legend);

        const list = document.createElement("div");
        list.className = "legacy-search-checkbox-subgroup-list";
        for (const subitem of subgroup.items) {
          const suboption = buildLegacySearchOption(subitem);
          suboption.classList.add("legacy-search-suboption-checkbox");
          list.appendChild(suboption);
        }
        fieldset.appendChild(list);
        subgroups.appendChild(fieldset);
      }
      group.appendChild(subgroups);
      return group;
    }

    if (item.suboptions) {
      const group = document.createElement("div");
      group.className = "legacy-search-option-group";
      group.appendChild(row);
      for (const subitem of item.suboptions) {
        const suboption = buildLegacySearchOption(subitem);
        suboption.classList.add("legacy-search-suboption-checkbox");
        group.appendChild(suboption);
      }
      return group;
    }

    if (item.id !== GOOGLE_TRANSLATE_OPTION.id) {
      return row;
    }

    const group = document.createElement("div");
    group.className = "legacy-search-option-group";
    group.appendChild(row);

    const suboption = document.createElement("div");
    suboption.classList.add("legacy-search-suboption");

    const etymologyLabel = document.createElement("label");
    etymologyLabel.classList.add("legacy-search-suboption-label");
    etymologyLabel.htmlFor = GOOGLE_TRANSLATE_OPTION.etymology.id;
    etymologyLabel.textContent = GOOGLE_TRANSLATE_OPTION.etymology.label;
    etymologyLabel.title = GOOGLE_TRANSLATE_OPTION.etymology.tooltip;
    suboption.appendChild(etymologyLabel);

    const target = document.createElement("select");
    target.id = GOOGLE_TRANSLATE_OPTION.etymology.id;
    target.name = GOOGLE_TRANSLATE_OPTION.etymology.id;
    target.title = GOOGLE_TRANSLATE_OPTION.etymology.tooltip;
    target.setAttribute("aria-label", GOOGLE_TRANSLATE_OPTION.etymology.accessibleLabel);

    for (const definition of GOOGLE_TRANSLATE_OPTION.etymology.options) {
      const option = document.createElement("option");
      option.value = definition.value;
      option.textContent = definition.label;
      target.appendChild(option);
    }
    suboption.appendChild(target);
    group.appendChild(suboption);

    const expansionRow = document.createElement("label");
    expansionRow.className = "legacy-search-item legacy-search-suboption-checkbox";
    expansionRow.htmlFor = GOOGLE_TRANSLATE_OPTION.expansion.id;

    const expansion = document.createElement("input");
    expansion.type = "checkbox";
    expansion.id = GOOGLE_TRANSLATE_OPTION.expansion.id;
    expansion.name = GOOGLE_TRANSLATE_OPTION.expansion.id;
    expansionRow.appendChild(expansion);

    const expansionCopy = document.createElement("span");
    expansionCopy.className = "legacy-search-label";
    expansionCopy.textContent = GOOGLE_TRANSLATE_OPTION.expansion.label;
    expansionRow.appendChild(expansionCopy);
    group.appendChild(expansionRow);

    return group;
  }

  function buildLegacyTranslationOption(item) {
    const row = document.createElement("label");
    row.className = "legacy-translation-item";
    if (item.suboption) {
      row.classList.add("legacy-translation-suboption");
    }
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

  function buildLegacyWikiOption(item) {
    const row = document.createElement("label");
    row.className = "legacy-wiki-item";
    row.htmlFor = item.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = item.id;
    checkbox.name = item.id;
    if (item.tooltip) {
      row.title = item.tooltip;
      checkbox.title = item.tooltip;
    }
    row.appendChild(checkbox);

    const copy = document.createElement("span");
    copy.className = "legacy-wiki-label";
    copy.textContent = item.label;
    row.appendChild(copy);

    return row;
  }

  function buildLegacyWikiGroup(group) {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "legacy-wiki-group";

    const title = document.createElement("legend");
    title.textContent = group.title;
    fieldset.appendChild(title);

    const list = document.createElement("div");
    list.className = "legacy-wiki-list";
    for (const item of group.items) {
      list.appendChild(buildLegacyWikiOption(item));
    }
    fieldset.appendChild(list);

    return fieldset;
  }

  function buildLegacyWikiPanel(tab, active) {
    const wrapper = document.createElement("section");
    wrapper.className = "tab-panel legacy-wiki-tab-panel" + (active ? " is-active" : "");
    wrapper.setAttribute("data-panel-id", tab.id);
    wrapper.setAttribute("role", "tabpanel");
    wrapper.hidden = !active;

    const shell = document.createElement("div");
    shell.className = "legacy-wiki-shell";

    const columns = document.createElement("div");
    columns.className = "legacy-wiki-columns";
    for (const group of tab.groups) {
      columns.appendChild(buildLegacyWikiGroup(group));
    }
    shell.appendChild(columns);

    const options = document.createElement("div");
    options.className = "legacy-wiki-options";
    options.appendChild(buildLegacyWikiOption(tab.exactMatchOption));
    options.appendChild(buildLegacyWikiOption(tab.masterOption));
    shell.appendChild(options);

    wrapper.appendChild(shell);
    return wrapper;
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
      list.appendChild(item.options ? buildSelectOption(item) : buildLegacyTranslationOption(item));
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

    shell.appendChild(buildLegacyTranslationGroup(DEVANAGARI_LOOKUP_GROUP.title, DEVANAGARI_LOOKUP_GROUP.items));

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
      if (subtab.id === "lang") {
        list.classList.add("legacy-search-list--lang");
      }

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

    if (tab.kind === "legacy-wiki") {
      return buildLegacyWikiPanel(tab, active);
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

  // Store the Custom values separately from the preset values shown in the form.
  let customSanskrit = {};

  function readForm() {
    const values = {};
    for (const key of Object.keys(AynAyn.DEFAULT_PREFERENCES)) {
      const field = form.elements.namedItem(key);
      if (field && field.type === "checkbox") {
        values[key] = field.checked;
      } else if (field && field.type === "select-one") {
        values[key] = field.value;
      }
    }
    values.hawramaniDictionaries = HAWRAMANI_DICTIONARY_OPTIONS
      .filter(option => form.elements.namedItem(option.id)?.checked)
      .map(option => option.category);
    return Object.assign(values, customSanskrit);
  }

  function applyPreferences(preferences) {
    customSanskrit = Object.fromEntries(SANSKRIT_READING_PREFERENCE_IDS.map(id =>
      [id, preferences[id] ?? AynAyn.DEFAULT_PREFERENCES[id]]));
    for (const key of Object.keys(AynAyn.DEFAULT_PREFERENCES)) {
      const field = form.elements.namedItem(key);
      if (field && field.type === "checkbox") {
        field.checked = Boolean(preferences[key]);
      } else if (field && field.type === "select-one") {
        if (key === "arabicTashkeelMode") {
          field.value = normalizeTashkeelMode(preferences[key]);
        } else {
          field.value = key === "sanskritReadingPreset" ? sanskritReadingMode(preferences) :
            typeof preferences[key] === "string" ? preferences[key] : "";
        }
        syncSelectDescription(field);
      }
    }
    const hawramaniDictionaries = Array.isArray(preferences.hawramaniDictionaries) ? preferences.hawramaniDictionaries : [];
    for (const option of HAWRAMANI_DICTIONARY_OPTIONS) {
      const field = form.elements.namedItem(option.id);
      if (field) {
        field.checked = hawramaniDictionaries.includes(option.category);
      }
    }
    syncGoogleAiControls();
    syncSearchSuboptions("livingarabic", LIVING_ARABIC_SUBOPTION_IDS);
    syncSearchSuboptions("cdsl", CDSL_SUBOPTION_IDS);
    syncSearchSuboptions("hawramaniEnabled", HAWRAMANI_SUBOPTION_IDS);
    syncWiktionaryControls();
    syncEthiopicControls();
    syncDevanagariControls();
    syncLatinControls();
    syncArabicTashkeelControls();
  }

  function syncArabicTashkeelControls() {
    const restore = form.elements.namedItem("restoreArabicSourceHarakat");
    const mode = form.elements.namedItem("arabicTashkeelMode");
    if (restore && mode) mode.disabled = !restore.checked;
  }

  function syncGoogleAiControls() {
    const googleTranslate = form.elements.namedItem("google_translate");
    const target = form.elements.namedItem("googleAiEtymologyTarget");
    const expansion = form.elements.namedItem("expandedGoogleAiSearch");
    if (!googleTranslate || !target || !expansion) {
      return;
    }

    target.disabled = !googleTranslate.checked;
    expansion.disabled = !googleTranslate.checked;
    const targetPlaceholder = target.children[0];
    if (targetPlaceholder && targetPlaceholder.value === "") {
      targetPlaceholder.textContent = target.value
        ? "Disable etymology"
        : "Choose language to enable";
    }
    if (expansion.parentNode) {
      expansion.parentNode.classList.toggle(
        "legacy-search-item--disabled",
        expansion.disabled
      );
    }
    const targetLabel = target.parentNode && target.parentNode.children[0];
    if (targetLabel) {
      const etymologyIsActive = !target.disabled && Boolean(target.value);
      targetLabel.classList.toggle(
        "legacy-search-suboption-label--inactive",
        !etymologyIsActive
      );
      targetLabel.classList.add("legacy-search-suboption-label--warning");
    }
  }

  function syncSearchSuboptions(masterId, optionIds) {
    const master = form.elements.namedItem(masterId);
    if (!master) {
      return;
    }

    for (const id of optionIds) {
      const suboption = form.elements.namedItem(id);
      if (!suboption) {
        continue;
      }
      suboption.disabled = !master.checked;
      if (suboption.parentNode) {
        suboption.parentNode.classList.toggle(
          "legacy-search-item--disabled",
          suboption.disabled
        );
      }
    }
  }

  function syncWiktionaryControls() {
    const master = form.elements.namedItem("wiktionary");
    const exactMatch = form.elements.namedItem("wiktionaryExactMatchOnly");
    if (!master || !exactMatch) {
      return;
    }

    exactMatch.disabled = !master.checked;
    if (exactMatch.parentNode) {
      exactMatch.parentNode.classList.toggle("legacy-search-item--disabled", exactMatch.disabled);
    }
  }

  function syncLatinControls() {
    const target = form.elements.namedItem("translitTarget");
    const smart = form.elements.namedItem("smartLatin");
    const suppress = form.elements.namedItem("suppressComments");
    if (!target || !smart || !suppress) return;
    const latin = target.value === "latin";
    const pureIso = latin && !smart.checked;

    function disable(id, disabled) {
      const control = form.elements.namedItem(id);
      if (!control) return;
      control.disabled = disabled;
      control.parentNode.classList.toggle("option-item--disabled", control.disabled);
    }

    disable("smartLatin", !latin);
    for (const id of [
      "omitDageshFromUngeminatedDaletTav",
      "useHatafPatah4AlifHamzaAbove",
      "useHatafQamatz4WawHamzaAbove",
      "useShvaForHamzaOnly",
      "use4AlifHamzaBelow",
      "dontUseSofiyot"
    ]) disable(id, latin);
    for (const id of [
      "replaceShadda", "ignoreStandaloneMadda", "ancientHejaziReading"
    ]) disable(id, pureIso);
    disable("omitSilentArticleLetters", pureIso || !suppress.checked);
  }

  function syncEthiopicControls() {
    const master = form.elements.namedItem("translitEthiopic");
    if (!master) return;
    for (const option of [ETHIOPIC_VOWEL_OPTION, ETHIOPIC_PRONUNCIATION_OPTION]) {
      const control = form.elements.namedItem(option.id);
      if (!control) continue;
      control.disabled = !master.checked;
      if (control.parentNode) control.parentNode.classList.toggle("option-item--disabled", control.disabled);
    }
  }

  function syncDevanagariControls() {
    const master = form.elements.namedItem("translitDevanagari");
    const language = form.elements.namedItem("devanagariLanguage");
    const iso = form.elements.namedItem("devanagariIso");
    const reading = form.elements.namedItem("devanagariReading");
    const equivalent = form.elements.namedItem("devanagariHideEquivalentReadings");
    if (!master || !language || !iso || !reading || !equivalent) return;
    if (!iso.checked && !reading.checked) iso.checked = true;
    for (const control of [language, iso, reading, equivalent]) {
      control.disabled = !master.checked ||
        control === equivalent && (!iso.checked || !reading.checked);
      control.parentNode.classList.toggle("option-item--disabled", control.disabled);
    }
    const isHindi = language.value === "hindi";
    const hindiJna = form.elements.namedItem("hindiJnaAsGg");
    if (hindiJna) {
      hindiJna.disabled = !master.checked || !reading.checked || !isHindi;
      hindiJna.parentNode.hidden = !isHindi;
      hindiJna.parentNode.classList.toggle("option-item--disabled", hindiJna.disabled);
    }
    const preset = form.elements.namedItem("sanskritReadingPreset");
    const isSanskrit = language.value === "sanskrit";
    if (preset) {
      preset.disabled = !master.checked || !reading.checked || !isSanskrit;
      preset.parentNode.hidden = !isSanskrit;
      preset.parentNode.classList.toggle("option-item--disabled", preset.disabled);
    }
    const isCustom = isSanskrit && preset?.value === "custom";
    const resetSanskrit = document.getElementById("resetSanskritReading");
    if (resetSanskrit) {
      resetSanskrit.hidden = !isCustom;
      resetSanskrit.disabled = !isCustom || preset.disabled;
    }
    const profile = sanskritReadingProfileFromPreferences({ ...customSanskrit, sanskritReadingPreset: preset?.value });
    for (const [name, parameter] of Object.entries(SANSKRIT_READING_PARAMETERS)) {
      const control = form.elements.namedItem(parameter.preference);
      if (!control) continue;
      control.value = profile[name] ?? parameter.choices[0];
      control.disabled = !master.checked || !reading.checked || !isSanskrit ||
        Object.hasOwn(SANSKRIT_READING_PRESETS, preset?.value);
      control.parentNode.classList.toggle("option-item--disabled", control.disabled);
    }
    const group = document.getElementById("sanskrit-reading-options");
    if (group) group.hidden = !isSanskrit;
    document.getElementById("devanagariReading-references").hidden = !isHindi;
  }

  function queuePreferenceSave(preferences, messages, { toggleId, reset = false } = {}) {
    const requestId = ++latestSaveRequest;
    const snapshot = Object.assign({}, preferences);
    const pendingToggles = toolbarTogglePreferences.filter(id => reset || id === toggleId);
    for (const id of pendingToggles) pendingToggleSaves.set(id, requestId);
    setStatus(messages.saving);

    saveQueue = saveQueue.then(async function () {
      try {
        let nextPreferences = snapshot;
        if (toggleId) {
          nextPreferences = { ...await AynAyn.loadPreferences(), [toggleId]: snapshot[toggleId] };
        } else if (!reset) {
          for (const id of toolbarTogglePreferences) snapshot[id] = savedPreferences[id];
        }
        const saved = await AynAyn.savePreferences(nextPreferences);
        savedPreferences = saved;
        if (requestId === latestSaveRequest) {
          applyPreferences(saved);
          setStatus(messages.saved);
        }
      } catch (error) {
        if (requestId === latestSaveRequest) {
          applyPreferences(savedPreferences);
          setStatus("Unable to save options.");
        }
      } finally {
        for (const id of pendingToggles) {
          if (pendingToggleSaves.get(id) === requestId) pendingToggleSaves.delete(id);
        }
      }
    });

    return saveQueue;
  }

  async function initialize() {
    const embedded = window !== window.top;

    if (embedded) {
      document.body.classList.add("embedded-view");
      optionsFooter.classList.add("hidden");
    }

    renderForm();
    activateTab(TABS[0].id);
    savedPreferences = await AynAyn.loadPreferences();
    applyPreferences(savedPreferences);
    setStatus("Options loaded.");

    AynAyn.rawApi?.storage?.onChanged?.addListener(function (changes, areaName) {
      if (areaName !== "sync" || !changes.preferences) return;
      for (const id of toolbarTogglePreferences) {
        const value = changes.preferences.newValue?.[id] ?? AynAyn.DEFAULT_PREFERENCES[id];
        savedPreferences[id] = value;
        const control = form.elements.namedItem(id);
        if (!pendingToggleSaves.has(id) && control) control.checked = Boolean(value);
      }
      syncArabicTashkeelControls();
    });

    form.addEventListener("change", function (event) {
      if (
        !event.target ||
        (event.target.type !== "checkbox" && event.target.type !== "select-one")
      ) {
        return;
      }

      const id = event.target.name;
      if (SANSKRIT_READING_PREFERENCE_IDS.includes(id)) {
        const preset = form.elements.namedItem("sanskritReadingPreset");
        if (preset.value === "default" && event.target.value !== AynAyn.DEFAULT_PREFERENCES[id]) {
          customSanskrit = Object.fromEntries(SANSKRIT_READING_PREFERENCE_IDS.map(key =>
            [key, form.elements.namedItem(key).value]));
          preset.value = "custom";
        } else if (preset.value === "custom") {
          customSanskrit[id] = event.target.value;
        }
      }
      syncGoogleAiControls();
      syncSearchSuboptions("livingarabic", LIVING_ARABIC_SUBOPTION_IDS);
      syncSearchSuboptions("cdsl", CDSL_SUBOPTION_IDS);
      syncSearchSuboptions("hawramaniEnabled", HAWRAMANI_SUBOPTION_IDS);
      syncWiktionaryControls();
      syncEthiopicControls();
      syncDevanagariControls();
      syncLatinControls();
      syncArabicTashkeelControls();
      const toggleId = toolbarTogglePreferences.includes(id) ? id : undefined;
      queuePreferenceSave(toggleId ? { [id]: event.target.checked } : readForm(), {
        saving: "Saving options...",
        saved: "Options saved."
      }, { toggleId });
    });

    if (resetButton) {
      resetButton.addEventListener("click", function () {
        const defaults = AynAyn.cloneDefaults();
        applyPreferences(defaults);
        queuePreferenceSave(defaults, {
          saving: "Restoring defaults...",
          saved: "Defaults restored."
        }, { reset: true });
      });
    }
  }

  initialize();
})();
