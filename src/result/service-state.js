/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
/**
 * One displayed source. The provider description remains separate from DOM,
 * navigation, retries and other mutable state belonging to this lookup.
 */
export class ServiceState {
  constructor(definition, state = {}) {
    this.button = null;
    this.frame = null;
    this.pane = null;
    this.loaded = false;
    this.loading = false;
    this.backUrl = definition.backUrl;
    this.probeOrder = definition.probeOrder;
    this._urlParameterRemoved = definition._urlParameterRemoved;
    this._urlParameterRedirectRetried = definition._urlParameterRedirectRetried;
    this.replaceDefinition(definition);
    Object.assign(this, state);
  }

  replaceDefinition(definition) {
    this.definition = definition;
    for (const name of ["_urlParameterRemoved", "_urlParameterRedirectRetried"]) {
      if (Object.hasOwn(definition, name)) this[name] = definition[name];
    }
    for (const name of [
      "chipLabel", "browserTabActions", "embedDirect", "frameCredentialless", "frameSandbox",
      "googleAiTranslation", "googleAiMode", "notFoundFallbackService",
      "requiresFrameHeaderSupport", "scrollRule", "sourceUrl",
      "_requestQueue", "_aiModeInputs"
    ]) this[name] = definition[name];
  }

  get title() { return this.definition.title; }
  get url() { return this.definition.url; }
  get groupTitle() { return this.definition.groupTitle; }
  get note() { return this.definition.note; }
  get probe() { return this.definition.probe; }
  get verification() { return this.definition.verification; }
  get frameOptions() { return this.definition.frameOptions; }
  get request() { return this.definition.request; }
  get dictionaryOnly() { return this.definition.dictionaryOnly; }
  get translationSourceCode() { return this.definition.translationSourceCode; }
  get translationTargetCode() { return this.definition.translationTargetCode; }
}
