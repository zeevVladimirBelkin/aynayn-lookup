/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Ze'ev (Zeev, Vladimir) Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup license only.
 **/
(function (global) {
  if (!global.com || !global.com.zeevbelkin || !global.com.zeevbelkin.utils) {
    return;
  }

  const utils = global.com.zeevbelkin.utils;
  const singleByteEncoderCache = new Map();
  const multibyteEncodings = new Set([
    "big5",
    "euc-jp",
    "euc-kr",
    "gb18030",
    "gbk",
    "iso-2022-jp",
    "shift_jis",
    "utf-16be",
    "utf-16le"
  ]);

  function createDecoder(charset) {
    const label = String(charset || "");
    try {
      return new global.TextDecoder(label);
    } catch (error) {
      throw new Error("Unsupported legacy charset " + label);
    }
  }

  function bytesToBinaryString(bytes) {
    let result = "";
    for (const byte of bytes) {
      result += String.fromCharCode(byte);
    }
    return result;
  }

  function binaryStringToBytes(binaryText) {
    const text = String(binaryText || "");
    const bytes = new Uint8Array(text.length);

    for (let index = 0; index < text.length; index += 1) {
      const value = text.charCodeAt(index);
      if (value > 0xff) {
        throw new Error("ConvertToUnicode expects a binary string");
      }
      bytes[index] = value;
    }

    return bytes;
  }

  function singleByteEncoderFor(encoding) {
    if (singleByteEncoderCache.has(encoding)) {
      return singleByteEncoderCache.get(encoding);
    }

    const decoder = new global.TextDecoder(encoding, { fatal: true });
    const byteByCharacter = new Map();

    for (let byte = 0; byte <= 0xff; byte += 1) {
      try {
        const character = decoder.decode(Uint8Array.of(byte));
        if (Array.from(character).length === 1 && !byteByCharacter.has(character)) {
          byteByCharacter.set(character, byte);
        }
      } catch (error) {
        continue;
      }
    }

    singleByteEncoderCache.set(encoding, byteByCharacter);
    return byteByCharacter;
  }

  function convertFromUnicode(decoder, text) {
    const input = String(text || "");

    if (decoder.encoding === "utf-8") {
      return bytesToBinaryString(new global.TextEncoder().encode(input));
    }

    if (multibyteEncodings.has(decoder.encoding)) {
      throw new Error("Multibyte encoding is not supported by the core JavaScript converter: " + decoder.encoding);
    }

    const byteByCharacter = singleByteEncoderFor(decoder.encoding);
    let result = "";

    for (const character of input) {
      const byte = byteByCharacter.has(character) ? byteByCharacter.get(character) : 0x3f;
      result += String.fromCharCode(byte);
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
      const decoder = createDecoder(charset);

      return {
        charset: decoder.encoding,
        ConvertFromUnicode: function (text) {
          return convertFromUnicode(decoder, text);
        },
        ConvertToUnicode: function (binaryText) {
          return decoder.decode(binaryStringToBytes(binaryText));
        }
      };
    }
  });
})(window);
