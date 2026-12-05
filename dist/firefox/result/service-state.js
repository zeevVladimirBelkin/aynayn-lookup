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
