/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { ar } from "../legacy/tables.js";
import { parseWord } from "./parsed-word.js";
import { analyzeArabicWord } from "./arabic-morphology.js";

export { buildFinalYudEvidence } from "./arabic-morphology.js";

function recoverFinalYud(parsedWord, finalYudEvidence) {
    if (!Array.from(parsedWord).some(character => character.attributes.maksura)) return;
    const analysis = analyzeArabicWord(parsedWord, { finalYudEvidence });
    if (analysis.finalLetter !== 'yud') return;
    const finalCharacter = parsedWord.at(analysis.finalCharacterIndex);
    const modifiers = finalCharacter.attributes.modifiers.map(modifier => modifier.character).join('');
    const recoveredYud = parseWord(ar.yeh + modifiers).first;
    finalCharacter.char = recoveredYud.char;
    finalCharacter.setAttributes(recoveredYud.attributes);
}

export { recoverFinalYud };
