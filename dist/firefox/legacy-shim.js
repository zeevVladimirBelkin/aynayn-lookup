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
const global = globalThis;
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

export const debug = Object.freeze({
  enabled: false,
  write: function () {
    return null;
  }
});

export function unicodeConverter(charset) {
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
