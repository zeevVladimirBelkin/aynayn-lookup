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
import { attachDownloads } from "./downloads.js";
import { attachHistoryOptions } from "./history.js";
import { AynAyn } from "../common-module.js";
import { normalizeTashkeelMode } from "../lex/tashkeel/modes.js";
import { CJK_SCRIPT_OPTIONS, ETHIOPIC_VOWEL_OPTION, ETHIOPIC_PRONUNCIATION_OPTION, KOREAN_SCRIPT_OPTION } from "../lex/lat/script-options.js";
import { SANSKRIT_READING_PARAMETERS, SANSKRIT_READING_PREFERENCE_IDS, SANSKRIT_READING_PRESETS, sanskritReadingMode, sanskritReadingProfileFromPreferences } from "../lex/lat/sanskrit-reading.js";
import {
  TABS, LEGACY_SEARCH_SUBTABS, LEGACY_TRANSLATION_SOURCE_ITEMS, LEGACY_TRANSLATION_TARGET_ITEMS, LEGACY_TRANSLATION_COMPATIBILITY_ITEMS,
  LIVING_ARABIC_SUBOPTION_IDS, CDSL_SUBOPTION_IDS, HAWRAMANI_DICTIONARY_OPTIONS, HAWRAMANI_SUBOPTION_IDS,
  SMART_LATIN_OPTION, GOOGLE_TRANSLATE_OPTION, PRIMARY_LOOKUP_LANGUAGE_OPTION, DEVANAGARI_LOOKUP_GROUP, SANSKRIT_RESET_ACTION
} from "./schema.js";

(function () {
  const form = document.getElementById("options-form");
  const tablist = document.getElementById("options-tablist");
  const panelsRoot = document.getElementById("options-panels");
  const optionsFooter = document.querySelector(".window-footer");
  const resetButton = document.getElementById("reset-button");
  const saveStatus = document.getElementById("save-status");
  const english = AynAyn.LOOKUP_TARGET_LANGUAGES.find(language => language.code === "en");
  const googleTranslateSuboptionIds = GOOGLE_TRANSLATE_OPTION.suboptions.map(option => option.id);
  const independentlySavedPreferences = [
    "translate", "restoreArabicSourceHarakat", "google_search", "google_translate", "keepPrimaryGoogleAiSelected", "stickyServiceTitle",
    "chineseMenuTransliteration"
  ];
  const pendingIndividualSaves = new Map();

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

  const choicePanels = new WeakMap();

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
    const hasChoicePanels = choices.some(choice => choice.references?.length || choice.suboptions?.length);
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
      if (!hasChoicePanels || !hasChoiceDescriptions) select.setAttribute("aria-describedby", optionDescription.id);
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
    if (hasChoiceDescriptions && !hasChoicePanels) {
      label.appendChild(optionDescription);
      syncSelectDescription(select);
      select.addEventListener("change", () => syncSelectDescription(select));
    }
    let control = withOptionReferences(label, item);
    if (hasChoicePanels) {
      const wrapper = document.createElement("div");
      wrapper.className = "option-with-suboptions";
      wrapper.appendChild(control);
      const details = document.createElement("div");
      details.className = "option-choice-panels";
      wrapper.appendChild(details);
      const panels = [];
      for (const choice of choices) {
        const panel = document.createElement("div");
        panel.className = "option-choice-panel";
        panel.id = item.id + "-" + choice.value + "-details";
        let description;
        if (choice.description) {
          description = document.createElement("div");
          description.className = "option-description option-choice-description";
          description.id = item.id + "-" + choice.value + "-description";
          description.textContent = choice.description;
          panel.appendChild(description);
        }
        const body = document.createElement("div");
        if (choice.suboptions?.length) {
          const group = document.createElement("fieldset");
          group.className = "option-suboptions";
          group.setAttribute("aria-label", choice.label);
          for (const suboption of choice.suboptions) group.appendChild(buildStandardOption(suboption));
          body.appendChild(group);
        }
        if (choice.references?.length || choice.suboptions?.length) {
          panel.appendChild(withOptionReferences(body, {
            id: item.id + "-" + choice.value,
            references: choice.references
          }));
        }
        details.appendChild(panel);
        panels.push({ choice, panel, description });
      }
      choicePanels.set(select, panels);
      syncSelectDescription(select);
      select.addEventListener("change", () => syncSelectDescription(select));
      control = wrapper;
    }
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
    for (const { choice, panel, description } of choicePanels.get(select) || []) {
      const inactive = choice.value !== select.value;
      panel.inert = inactive;
      if (!inactive && description) select.setAttribute("aria-describedby", description.id);
      else if (!inactive && !select.closest("label")?.querySelector(".option-description")) {
        select.removeAttribute("aria-describedby");
      }
      for (const { id } of choice.suboptions || []) {
        const control = document.getElementById(id);
        if (control) {
          control.disabled = inactive || select.disabled;
          control.parentNode.classList.toggle("option-item--disabled", control.disabled);
        }
      }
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
      const profile = list.querySelector("#arabicReadingProfile");
      if (profile) {
        const entries = choicePanels.get(profile);
        const spacer = document.createElement("div");
        spacer.setAttribute("aria-hidden", "true");
        list.appendChild(spacer);
        const updateSpacer = () => {
          const heights = entries.map(({ panel: choicePanel }) => choicePanel.getBoundingClientRect().height);
          const activeIndex = entries.findIndex(({ choice }) => choice.value === profile.value);
          spacer.style.height = Math.max(0, ...heights.map(height => height - (heights[activeIndex] || 0))) + "px";
        };
        const observer = new ResizeObserver(updateSpacer);
        for (const { panel: choicePanel } of entries) observer.observe(choicePanel);
        profile.addEventListener("change", updateSpacer);
      }
      panel.appendChild(list);
      if (subtab.action === "history") attachHistoryOptions(panel);
      if (subtab.action === "reset" && resetButton) {
        const actions = document.createElement("div");
        actions.className = "option-actions";
        actions.appendChild(resetButton);
        panel.appendChild(actions);
      }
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
    if (item.description) {
      const description = document.createElement("span");
      description.id = item.id + "-description";
      description.className = "option-description legacy-search-description";
      description.textContent = item.description;
      copy.id = item.id + "-label";
      checkbox.setAttribute("aria-labelledby", copy.id);
      checkbox.setAttribute("aria-describedby", description.id);
      row.appendChild(description);
    }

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

    return row;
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

  function buildLegacyWikiPanel(tab) {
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

    return shell;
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
    wrapper.appendChild(buildSelectOption(PRIMARY_LOOKUP_LANGUAGE_OPTION));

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

      if (subtab.kind === "legacy-wiki") {
        panel.appendChild(buildLegacyWikiPanel(subtab));
      } else {
        const list = document.createElement("div");
        list.className = "legacy-search-list";
        if (subtab.id === "lang") {
          list.classList.add("legacy-search-list--lang");
        }

        for (const item of subtab.items) {
          list.appendChild(buildLegacySearchOption(item));
        }
        panel.appendChild(list);
      }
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

    const panel = buildStandardPanel(tab, active);
    if (tab.id === "downloads") attachDownloads(panel);
    return panel;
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
      } else if (field && field.type === "select-one" && key !== PRIMARY_LOOKUP_LANGUAGE_OPTION.id) {
        if (key === "arabicTashkeelMode") {
          field.value = normalizeTashkeelMode(preferences[key]);
        } else if (key === "arabicReadingProfile") {
          field.value = AynAyn.resolveArabicReadingProfile(preferences);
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
    syncPrimaryLookupLanguage(preferences.primaryLookupLanguage);
    syncSearchSuboptions(GOOGLE_TRANSLATE_OPTION.id, googleTranslateSuboptionIds);
    syncSearchSuboptions("livingarabic", LIVING_ARABIC_SUBOPTION_IDS);
    syncSearchSuboptions("cdsl", CDSL_SUBOPTION_IDS);
    syncSearchSuboptions("hawramaniEnabled", HAWRAMANI_SUBOPTION_IDS);
    syncWiktionaryControls();
    syncEthiopicControls();
    syncKoreanControls();
    syncJapaneseControls();
    syncChineseControls();
    syncDevanagariControls();
    syncLatinControls();
    syncArabicTashkeelControls();
  }

  function syncArabicTashkeelControls() {
    const restore = form.elements.namedItem("restoreArabicSourceHarakat");
    const mode = form.elements.namedItem("arabicTashkeelMode");
    if (restore && mode) mode.disabled = !restore.checked;
    const prosody = form.elements.namedItem("arabicProsodyFilter");
    const disableExperimental = !restore?.checked || mode?.value === "unconditional";
    if (restore && prosody) prosody.disabled = disableExperimental;
    const agreement = form.elements.namedItem("arabicDictionaryAgreement");
    if (restore && agreement) agreement.disabled = disableExperimental;
  }

  function syncPrimaryLookupLanguage(requestedLanguage) {
    const select = form.elements.namedItem(PRIMARY_LOOKUP_LANGUAGE_OPTION.id);
    const checkedLanguages = AynAyn.LOOKUP_TARGET_LANGUAGES.filter(language =>
      form.elements.namedItem(language.id).checked);
    const languages = checkedLanguages.length ? checkedLanguages : [english];
    select.innerHTML = "";
    for (const language of languages) {
      const option = document.createElement("option");
      option.value = language.code;
      option.textContent = language.label;
      select.appendChild(option);
    }
    select.value = AynAyn.resolvePrimaryLookupLanguage(requestedLanguage, checkedLanguages);
    select.disabled = checkedLanguages.length < 2;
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
      "replaceShadda", "ignoreStandaloneMadda", "arabicReadingProfile"
    ]) disable(id, pureIso);
    const profile = form.elements.namedItem("arabicReadingProfile");
    if (profile) syncSelectDescription(profile);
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

  function syncKoreanControls() {
    const master = form.elements.namedItem(KOREAN_SCRIPT_OPTION.id);
    const mode = form.elements.namedItem("koreanTransliterationMode");
    const system = form.elements.namedItem("koreanPhoneticSystem");
    const cyrillicOnly = mode.value === "phonetic" && system.value === "kontsevich";
    for (const { id } of KOREAN_SCRIPT_OPTION.suboptions) {
      const control = form.elements.namedItem(id);
      if (!control) continue;
      control.disabled = !master.checked || (control === system && mode.value === "yale") ||
        (id === "koreanUseBarredI" && cyrillicOnly);
      control.parentNode.classList.toggle("option-item--disabled", control.disabled);
    }
  }

  function syncJapaneseControls() {
    const master = form.elements.namedItem("translitJapanese");
    const mode = form.elements.namedItem("japaneseTransliterationMode");
    if (!master || !mode) return;
    mode.disabled = !master.checked;
    mode.parentNode.classList.toggle("option-item--disabled", mode.disabled);
  }

  function syncChineseControls() {
    const master = form.elements.namedItem("translitChinese");
    const mode = form.elements.namedItem("chineseTransliterationMode");
    if (!master || !mode) return;
    const phoneticOnly = mode.value === "phonetic";
    const chineseOption = CJK_SCRIPT_OPTIONS.find(option => option.id === "translitChinese");
    for (const { id } of chineseOption.suboptions) {
      const control = form.elements.namedItem(id);
      if (!control) continue;
      control.disabled = !master.checked || (id === "chineseJoinCharacters" && phoneticOnly);
      control.parentNode.classList.toggle("option-item--disabled", control.disabled);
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

  function queuePreferenceSave(preferences, messages, { preferenceId, reset = false } = {}) {
    const requestId = ++latestSaveRequest;
    const snapshot = Object.assign({}, preferences);
    const pendingIds = independentlySavedPreferences.filter(id => reset || id === preferenceId);
    for (const id of pendingIds) pendingIndividualSaves.set(id, requestId);
    setStatus(messages.saving);

    saveQueue = saveQueue.then(async function () {
      try {
        let nextPreferences = snapshot;
        if (!reset) {
          const storedPreferences = await AynAyn.loadPreferences();
          if (preferenceId) {
            nextPreferences = { ...storedPreferences, [preferenceId]: snapshot[preferenceId] };
          } else {
            for (const id of independentlySavedPreferences) snapshot[id] = storedPreferences[id];
          }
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
        for (const id of pendingIds) {
          if (pendingIndividualSaves.get(id) === requestId) pendingIndividualSaves.delete(id);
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
    // Keep consent device-local, outside the synchronized preferences.
    const localControls = ["allowResultExtensions"]
      .map(name => form.elements.namedItem(name)).filter(Boolean);
    for (const control of localControls) {
      control.checked = (await AynAyn.rawApi.storage.local.get(control.name))[control.name] === true;
      control.addEventListener("change", async () => {
        try {
          await AynAyn.rawApi.storage.local.set({
            [control.name]: control.checked,
            allowResultExtensionsRevision: crypto.randomUUID()
          });
          setStatus("Saved on this device.");
        } catch {
          control.checked = !control.checked;
          setStatus("Could not save the result window setting.");
        }
      });
    }
    activateTab(TABS[0].id);
    savedPreferences = await AynAyn.loadPreferences();
    applyPreferences(savedPreferences);
    setStatus("Options loaded.");

    AynAyn.rawApi?.storage?.onChanged?.addListener(function (changes, areaName) {
      if (areaName === "local") {
        for (const control of localControls) {
          if (changes[control.name]) control.checked = changes[control.name].newValue === true;
        }
      }
      if (areaName !== "sync" || !changes.preferences) return;
      for (const id of independentlySavedPreferences) {
        const value = changes.preferences.newValue?.[id] ?? AynAyn.DEFAULT_PREFERENCES[id];
        savedPreferences[id] = value;
        const control = form.elements.namedItem(id);
        if (!control || pendingIndividualSaves.has(id)) continue;
        if (control.type === "checkbox") control.checked = Boolean(value);
        else control.value = value;
      }
      syncSearchSuboptions(GOOGLE_TRANSLATE_OPTION.id, googleTranslateSuboptionIds);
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
      if (localControls.includes(event.target)) return;
      if (AynAyn.LOOKUP_TARGET_LANGUAGES.some(language => language.id === id)) {
        const selected = form.elements.namedItem(PRIMARY_LOOKUP_LANGUAGE_OPTION.id).value;
        syncPrimaryLookupLanguage(selected);
      }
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
      syncSearchSuboptions(GOOGLE_TRANSLATE_OPTION.id, googleTranslateSuboptionIds);
      syncSearchSuboptions("livingarabic", LIVING_ARABIC_SUBOPTION_IDS);
      syncSearchSuboptions("cdsl", CDSL_SUBOPTION_IDS);
      syncSearchSuboptions("hawramaniEnabled", HAWRAMANI_SUBOPTION_IDS);
      syncWiktionaryControls();
      syncEthiopicControls();
      syncKoreanControls();
      syncJapaneseControls();
      syncChineseControls();
      syncDevanagariControls();
      syncLatinControls();
      syncArabicTashkeelControls();
      const preferenceId = independentlySavedPreferences.includes(id) ? id : undefined;
      const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
      queuePreferenceSave(preferenceId ? { [id]: value } : readForm(), {
        saving: "Saving options...",
        saved: "Options saved."
      }, { preferenceId });
    });

    if (resetButton) {
      resetButton.addEventListener("click", function () {
        if (localControls.length) AynAyn.rawApi.storage.local.remove([
          ...localControls.map(control => control.name), "allowResultExtensionsRevision"
        ]);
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
