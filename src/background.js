const MENU_ID = "aynayn-lookup-selection";
const USES_BROWSER_PROMISES = typeof browser !== "undefined";
const BASE_MENU_TITLE = "Ayn Ayn ...";
const selectionCache = new Map();
let currentPreferences = AynAyn.cloneDefaults();
let menuOperation = Promise.resolve();

function contextMenusApi() {
  return AynAyn.rawApi.contextMenus;
}

function legacyCore() {
  return self.com.zeevbelkin.alifAlef;
}

function queueMenuOperation(operation) {
  const nextOperation = menuOperation.catch(function () {
    return null;
  }).then(operation);

  menuOperation = nextOperation;
  return nextOperation;
}

function updateContextMenu(properties) {
  const api = contextMenusApi();

  if (USES_BROWSER_PROMISES) {
    return api.update(MENU_ID, properties);
  }

  return new Promise(function (resolve, reject) {
    api.update(MENU_ID, properties, function () {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve();
    });
  });
}

function createContextMenu(properties) {
  const api = contextMenusApi();

  if (USES_BROWSER_PROMISES) {
    return Promise.resolve().then(function () {
      api.create(properties);
    });
  }

  return new Promise(function (resolve, reject) {
    api.create(properties, function () {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve();
    });
  });
}

function isDuplicateMenuError(error) {
  return /duplicate id/i.test(error && error.message ? error.message : "");
}

async function ensureMenu(title) {
  const menuProperties = {
    title: title,
    contexts: ["all"]
  };

  try {
    await updateContextMenu(menuProperties);
    return;
  } catch (updateError) {
    try {
      await createContextMenu(
        Object.assign(
          {
            id: MENU_ID
          },
          menuProperties
        )
      );
      return;
    } catch (createError) {
      if (isDuplicateMenuError(createError)) {
        await updateContextMenu(menuProperties);
        return;
      }
      throw createError;
    }
  }
}

function shortenForMenu(text) {
  if (text.length > 20) {
    return text.substring(0, 16) + " ...";
  }
  return text;
}

function buildMenuPreview(selectionText) {
  const normalizedSelection = AynAyn.normalizeText(selectionText);
  if (!normalizedSelection) {
    return "";
  }

  const previewSource = shortenForMenu(normalizedSelection.replace(/\s+/g, " "));
  const core = legacyCore();
  const isSemitic = core.anySemitic(previewSource);
  const isTransliterable = isSemitic && core.anyTransliterable(previewSource);

  if (!isTransliterable) {
    return previewSource;
  }

  return core.transliterate(
    previewSource,
    currentPreferences.replaceShadda,
    false,
    currentPreferences.dontUseSofiyot
  );
}

function buildMenuTitle(selectionText) {
  const preview = buildMenuPreview(selectionText);
  return preview ? "Ayn Ayn: " + preview : BASE_MENU_TITLE;
}

function updateMenuTitle(selectionText) {
  const title = buildMenuTitle(selectionText);
  return queueMenuOperation(function () {
    return ensureMenu(title);
  });
}

async function createMenus() {
  return queueMenuOperation(function () {
    return ensureMenu(BASE_MENU_TITLE);
  });
}

async function getActiveTab() {
  const tabs = await AynAyn.queryTabs({ active: true, currentWindow: true });
  return tabs && tabs.length ? tabs[0] : null;
}

async function extractSelectionFromTab(tabId) {
  if (!tabId) {
    return "";
  }
  try {
    const results = await AynAyn.executeScript({
      target: { tabId: tabId },
      func: function () {
        function selectedTextFromActiveElement(element) {
          if (!element) {
            return "";
          }

          const isTextInput =
            element instanceof HTMLTextAreaElement ||
            (element instanceof HTMLInputElement &&
              /^(search|text|url|tel|password)$/i.test(element.type || ""));

          if (isTextInput && element.selectionStart !== element.selectionEnd) {
            return element.value.substring(element.selectionStart, element.selectionEnd);
          }
          return "";
        }

        const activeElementSelection = selectedTextFromActiveElement(document.activeElement);
        if (activeElementSelection) {
          return activeElementSelection;
        }

        const selection = window.getSelection ? window.getSelection().toString() : "";
        return selection || "";
      }
    });

    if (!results || !results.length) {
      return "";
    }

    return AynAyn.normalizeText(results[0].result);
  } catch (error) {
    return "";
  }
}

async function openLookup(text, sourceTab) {
  await AynAyn.saveLookup({
    text: text,
    source: sourceTab
      ? {
          title: sourceTab.title || "",
          url: sourceTab.url || ""
        }
      : null
  });

  await AynAyn.createTab({
    url: AynAyn.rawApi.runtime.getURL("result.html")
  });
}

async function lookupFromSelection(selectionText, fallbackTab) {
  const normalizedSelection = AynAyn.normalizeText(selectionText);
  if (normalizedSelection) {
    await openLookup(normalizedSelection, fallbackTab);
    return;
  }
  await openLookup("", fallbackTab);
}

async function lookupFromActiveTab() {
  const tab = await getActiveTab();
  const selection = tab ? await extractSelectionFromTab(tab.id) : "";
  await lookupFromSelection(selection, tab);
}

async function initializePreferences() {
  currentPreferences = await AynAyn.loadPreferences();
}

async function syncTitleForActiveTab() {
  const tab = await getActiveTab();
  let cachedSelection = tab && selectionCache.has(tab.id) ? selectionCache.get(tab.id) : "";

  if (tab && !cachedSelection) {
    cachedSelection = await extractSelectionFromTab(tab.id);
    if (cachedSelection) {
      selectionCache.set(tab.id, cachedSelection);
    }
  }

  try {
    await updateMenuTitle(cachedSelection);
  } catch (error) {
    return;
  }
}

AynAyn.rawApi.runtime.onInstalled.addListener(function () {
  initializePreferences();
  createMenus();
});
AynAyn.rawApi.runtime.onStartup.addListener(function () {
  initializePreferences();
  createMenus();
});
AynAyn.rawApi.contextMenus.onClicked.addListener(function (info, tab) {
  if (info.menuItemId !== MENU_ID) {
    return;
  }
  lookupFromSelection(info.selectionText || "", tab);
});

AynAyn.rawApi.runtime.onMessage.addListener(function (message, sender) {
  if (!message || message.type !== "aynayn-selection" || !sender.tab) {
    return false;
  }

  selectionCache.set(sender.tab.id, AynAyn.normalizeText(message.selection));
  if (sender.tab.active) {
    updateMenuTitle(message.selection).catch(function () {
      return null;
    });
  }
  return false;
});

AynAyn.rawApi.action.onClicked.addListener(function () {
  lookupFromActiveTab();
});

AynAyn.rawApi.commands.onCommand.addListener(function (command) {
  if (command === "lookup-selection") {
    lookupFromActiveTab();
  }
});

AynAyn.rawApi.tabs.onActivated.addListener(function () {
  syncTitleForActiveTab();
});

AynAyn.rawApi.tabs.onRemoved.addListener(function (tabId) {
  selectionCache.delete(tabId);
});

AynAyn.rawApi.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
  if (changeInfo.status === "loading") {
    selectionCache.delete(tabId);
    if (tab && tab.active) {
      syncTitleForActiveTab();
    }
  }
});

AynAyn.rawApi.storage.onChanged.addListener(function (changes, areaName) {
  if (areaName === "sync" && changes.preferences && changes.preferences.newValue) {
    currentPreferences = Object.assign(AynAyn.cloneDefaults(), changes.preferences.newValue);
    syncTitleForActiveTab();
  }
});

initializePreferences()
  .then(function () {
    return createMenus();
  })
  .then(function () {
    return syncTitleForActiveTab();
  });
