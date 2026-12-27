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
import { AynAyn } from "./common-module.js";
export const SANDHI_RESOURCE = "sanskrit-sandhi";
export const CHINESE_RESOURCE = "pinyin-pro-zh";
export const RESOURCE_DEFINITIONS = Object.freeze({
  [SANDHI_RESOURCE]: Object.freeze({name:"Sanskrit Sandhi Index",formatVersion:1}),
  [CHINESE_RESOURCE]: Object.freeze({name:"Extended Chinese Pinyin and Names Dictionary",formatVersion:2})
});
export function resourceCommand(action, id = SANDHI_RESOURCE, key) {
  return AynAyn.sendMessage({type:"aynayn-resource", action, id, key}).then(result => {
    if (!result?.ok) throw Error(result?.error || "Resource manager unavailable");
    return result.value;
  });
}
