(function (global) {
  const AynAyn = global.AynAyn;
  if (!AynAyn) {
    throw new Error("AynAyn common helpers must load before Ge'ez providers.");
  }

  const ABYSSINICA_BASE_URL = "https://dictionary.abyssinica.com/";

  function buildPublicUrl(query, sourceLanguage) {
    let prefix = "";
    if (sourceLanguage === "gez") {
      prefix = "ge/";
    }

    const path = AynAyn.normalizeText(query).replace(/\s+/g, "-");
    return ABYSSINICA_BASE_URL + prefix + encodeURIComponent(path);
  }

  function buildDirectLink(query, title, sourceLanguage, frameSandbox) {
    return {
      title: title,
      note: query,
      url: buildPublicUrl(query, sourceLanguage),
      embedDirect: true,
      frameSandbox: frameSandbox,
      scrollRule: { toTagName: "h1" },
      requiresFrameHeaderSupport: false,
      probe: {
        type: "direct-frame",
        requestFactory: function (candidate) {
          return {
            method: "GET",
            url: buildPublicUrl(candidate, sourceLanguage)
          };
        },
        presenceRule: {
          foundSelector:
            "#definitionsContainer" +
            '[data-aynayn-abyssinica-presence="found"]',
          notFoundSelector:
            "#definitionsContainer" +
            '[data-aynayn-abyssinica-presence="not-found"]',
          notFoundString:
            "ቀጥታ ትርጉም አልተገኘም።",
          waitMs: 10000
        }
      }
    };
  }

  function buildLinks(model, preferences, frameSandbox) {
    const query = AynAyn.normalizeText(model.input);
    if (!query) {
      return [];
    }

    if (model.script === "geez") {
      const links = [
        buildDirectLink(
          query,
          "Abyssinica(am)",
          "am",
          frameSandbox
        )
      ];

      if (preferences.translateFromGeez) {
        links.push(
          buildDirectLink(
            query,
            "Abyssinica(gez)",
            "gez",
            frameSandbox
          )
        );
      }

      return links;
    }

    if (
      model.script !== "west" ||
      !preferences.translateToAmharic
    ) {
      return [];
    }

    return [
      buildDirectLink(
        query,
        "Abyssinica(en>)",
        "en",
        frameSandbox
      )
    ];
  }

  global.AynAynGeezProviders = {
    buildLinks: buildLinks
  };
})(typeof window !== "undefined" ? window : self);
