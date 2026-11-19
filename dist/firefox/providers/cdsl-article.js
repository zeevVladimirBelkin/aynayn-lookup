/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
const BODY_ELEMENTS = new Map([
  ["i", "em"], ["b", "strong"], ["sup", "sup"], ["sub", "sub"],
  ["p", "p"], ["br", "br"], ["ab", "span"], ["lex", "em"], ["ls", "cite"]
]);
const ARTICLE_STYLE = [
  "body { margin: 1em; color: #20242b; background: white; font: 16px/1.55 system-ui, sans-serif; overflow-wrap: anywhere; }",
  "header { border-bottom: 1px solid #ccd2dc; padding-bottom: .6em; }",
  "h1 { font-size: 1.1em; margin: 0; }",
  "h2 { font-size: 1.18em; margin: 0 0 .25em; }",
  "p { margin: .4em 0; }",
  "article { padding: .8em 0; border-bottom: 1px solid #e2e5eb; }",
  "footer, .record-note { font-size: .84em; color: #4d5665; }",
  "footer { margin-top: .8em; }"
].join("\n");

function readXml(source) {
  if (typeof source !== "string" || !source || /<!doctype/i.test(source)) return null;
  const document = new DOMParser().parseFromString(source, "application/xml");
  return document.getElementsByTagName("parsererror").length ? null : document.documentElement;
}

export function parseCdslRecord(source, output) {
  const root = readXml(source);
  const heading = root?.querySelector("h > key2")?.textContent.trim() ||
    root?.querySelector("h > key1")?.textContent.trim();
  const body = root?.querySelector("body");
  const number = root?.querySelector("tail > L")?.textContent.trim();
  if (!heading || !body?.textContent.trim() || !/^\d+(?:\.\d+)?$/.test(number || "")) return null;
  return {
    number, heading, body, output,
    text: body.textContent,
    page: root.querySelector("tail > pc")?.textContent.trim() || ""
  };
}

function phrasePattern(phrase) {
  const words = phrase.normalize("NFC").trim().split(/\s+/u);
  const escaped = words.map(word => word.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&"));
  const wordCharacters = "[\\p{L}\\p{M}\\p{N}]";
  return new RegExp("(?<!" + wordCharacters + ")" + escaped.join("\\s+") + "(?!" + wordCharacters + ")", "gu");
}

export function containsCdslPhrase(text, phrase) {
  return Boolean(phrase.trim()) && phrasePattern(phrase).test(text.normalize("NFC"));
}

export function findCdslPhraseEntry(source, phrase) {
  const entry = readXml(source);
  if (entry?.localName !== "entry") return null;
  const key = Array.from(entry.querySelectorAll('form > orth[type="lemma"]')).find(orth =>
    orth.getAttribute("notation") === "transliterated" &&
    orth.getAttributeNS("http://www.w3.org/XML/1998/namespace", "lang") === "san-Latn-x-SLP1"
  )?.textContent.trim();
  if (!key || !Array.from(entry.getElementsByTagName("sense")).some(sense =>
    containsCdslPhrase(sense.textContent, phrase)
  )) return null;
  return { key, number: entry.getAttribute("n") };
}

function appendText(target, text, pattern) {
  if (!pattern) {
    target.append(text);
    return;
  }

  const normalized = text.normalize("NFC");
  let end = 0;
  for (const match of normalized.matchAll(pattern)) {
    const mark = target.ownerDocument.createElement("mark");
    mark.textContent = match[0];
    target.append(normalized.slice(end, match.index), mark);
    end = match.index + match[0].length;
  }
  target.append(normalized.slice(end));
}

function appendEntryBody(target, source, pattern) {
  for (const child of source.childNodes) {
    if (child.nodeType === 3 || child.nodeType === 4) {
      appendText(target, child.nodeValue, pattern);
    } else if (child.nodeType === 1) {
      const tag = child.localName === "div"
        ? (child.hasChildNodes() ? "div" : "br")
        : BODY_ELEMENTS.get(child.localName);
      const next = tag ? target.ownerDocument.createElement(tag) : target;
      appendEntryBody(next, child, pattern);
      if (tag) target.append(next);
    }
  }
}

export function renderCdslArticle(dictionary, records, query, phrase) {
  const page = document.implementation.createHTMLDocument(dictionary.edition);
  page.documentElement.lang = "en";
  function append(parent, tag, text = "") {
    const element = page.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }

  const charset = append(page.head, "meta");
  charset.setAttribute("charset", "utf-8");
  append(page.head, "style", ARTICLE_STYLE);
  const main = append(page.body, "main");
  const header = append(main, "header");
  append(header, "h1", dictionary.edition);
  if (phrase || query !== records[0].heading) append(header, "p", "Lookup: " + query);

  for (const record of records) {
    const article = append(main, "article");
    const heading = append(article, "h2", record.heading);
    heading.lang = record.output === "slp1" ? "sa-Latn" : "sa-Deva";
    const caption = [record.page && "Print reference " + record.page, record.output === "slp1" && "SLP1 transliteration"]
      .filter(Boolean).join(" · ");
    if (caption) append(article, "p", caption).className = "record-note";
    const highlight = phrase && (record.output === "slp1" ? phrase.slp1 : phrase.deva);
    appendEntryBody(append(article, "div"), record.body, highlight && phrasePattern(highlight));
  }

  const footer = append(main, "footer");
  append(footer, "p", "Cologne Digital Sanskrit Dictionaries, University of Cologne. Digital edition © 2014 The Sanskrit Library and Thomas Malten.");
  append(footer, "p", "Local presentation by AynAyn. Archive licence: CC BY-NC-SA 3.0 · https://creativecommons.org/licenses/by-nc-sa/3.0/");
  return "<!doctype html>\n" + page.documentElement.outerHTML;
}

export function mountCdslArticle(frame, html) {
  frame.setAttribute("sandbox", "");
  frame.srcdoc = html;
}
