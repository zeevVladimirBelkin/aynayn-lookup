(function (global) {
  function hasPhoenician(text) {
    for (const character of String(text || "")) {
      const codePoint = character.codePointAt(0);
      if (codePoint >= 0x10900 && codePoint <= 0x1091f) {
        return true;
      }
    }
    return false;
  }

  function detectScript(metrics) {
    if (metrics.prev === "phoe") {
      return "phoen";
    }
    if (
      metrics.prev === "syr" ||
      metrics.prev === "arab" ||
      metrics.prev === "heb" ||
      metrics.prev === "impar" ||
      metrics.prev === "geez" ||
      metrics.prev === "rus" ||
      metrics.prev === "west"
    ) {
      return metrics.prev;
    }
    return "other";
  }

  function dedupeLinks(links) {
    const seen = new Set();
    const result = [];
    for (const link of links) {
      if (!link || !link.url || seen.has(link.url)) {
        continue;
      }
      seen.add(link.url);
      result.push(link);
    }
    return result;
  }

  function ensureQueries(candidates, fallback) {
    const list = global.AynAyn.uniqueStrings(
      (candidates && candidates.length ? candidates : [fallback]).filter(Boolean)
    );
    return list.slice(0, 8);
  }

  function filterQueries(candidates, predicate) {
    const matches = [];
    for (const candidate of candidates || []) {
      const text = global.AynAyn.normalizeText(candidate);
      if (text && predicate(text)) {
        matches.push(text);
      }
    }
    return global.AynAyn.uniqueStrings(matches);
  }

  function valueAtPath(value, path) {
    if (path === undefined || path === null || path === "") {
      return value;
    }

    const segments = Array.isArray(path) ? path : String(path).split(".");
    let current = value;

    for (const segment of segments) {
      if (current === undefined || current === null) {
        return undefined;
      }
      current = current[segment];
    }

    return current;
  }

  function findResponseQueryMatch(response, queryMatch, query) {
    const collection = valueAtPath(response, queryMatch.collectionPath);
    const entries = Array.isArray(collection) ? collection : [collection];
    const valuePaths = queryMatch.valuePaths || [queryMatch.valuePath];

    for (const valuePath of valuePaths) {
      for (const entry of entries) {
        if (valueAtPath(entry, valuePath) === query) {
          return entry;
        }
      }
    }

    return null;
  }

  function responseMatchesQuery(response, queryMatch, query) {
    return Boolean(findResponseQueryMatch(response, queryMatch, query));
  }

  function stripEmbeddedScripts(html) {
    return String(html || "").replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "");
  }

  global.AynAynProviderUtils = {
    dedupeLinks: dedupeLinks,
    detectScript: detectScript,
    ensureQueries: ensureQueries,
    filterQueries: filterQueries,
    findResponseQueryMatch: findResponseQueryMatch,
    hasPhoenician: hasPhoenician,
    responseMatchesQuery: responseMatchesQuery,
    stripEmbeddedScripts: stripEmbeddedScripts,
    valueAtPath: valueAtPath
  };
})(typeof window !== "undefined" ? window : self);
