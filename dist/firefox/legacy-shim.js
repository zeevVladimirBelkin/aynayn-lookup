(function (global) {
  if (!global.com || !global.com.zeevbelkin || !global.com.zeevbelkin.utils) {
    return;
  }

  const utils = global.com.zeevbelkin.utils;
  const windows1251HighCharacters =
    "ЂЃ‚ѓ„…†‡€‰Љ‹ЊЌЋЏ" +
    "ђ‘’“”•–—\0™љ›њќћџ" +
    " ЎўЈ¤Ґ¦§Ё©Є«¬­®Ї" +
    "°±Ііґµ¶·ё№є»јЅѕї" +
    "АБВГДЕЖЗИЙКЛМНОП" +
    "РСТУФХЦЧШЩЪЫЬЭЮЯ" +
    "абвгдежзийклмноп" +
    "рстуфхцчшщъыьэюя";

  function convertUnicodeToWindows1251(text) {
    let result = "";

    for (const character of String(text || "")) {
      const codePoint = character.codePointAt(0);
      if (codePoint <= 0x7f) {
        result += character;
        continue;
      }

      const highByteIndex = windows1251HighCharacters.indexOf(character);
      result += String.fromCharCode(highByteIndex >= 0 ? highByteIndex + 0x80 : 0x3f);
    }

    return result;
  }

  utils.extend("com.zeevbelkin.utils", {
    uses_mod: function () {
      return null;
    },
    debug: {
      enabled: false,
      write: function () {
        return null;
      }
    },
    unicodeConverter: function (charset) {
      if (String(charset || "").toLowerCase() !== "windows-1251") {
        throw new Error("Unsupported legacy charset " + String(charset || ""));
      }

      return {
        charset: "windows-1251",
        ConvertFromUnicode: convertUnicodeToWindows1251
      };
    }
  });
})(window);
