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
import {matchCompiledPartial} from './partial.js';
export function compileCatalog(data){
 const out={};
 for(const [meter,pairs] of Object.entries(data.pairs)){
  const sadr=new Set(),ajuz=new Set(),links=new Map();
  for(const [a,b] of pairs){
   if(!/^1[01]*$/u.test(a)||!/^1[01]*$/u.test(b))throw Error('Invalid pair '+meter);
   sadr.add(a);ajuz.add(b);
   if(!links.has(a))links.set(a,new Set());links.get(a).add(b);
  }
  out[meter]={sadr:[...sadr],ajuz:[...ajuz],links};
 }
 return out;
}
function union(list){return list[0].map((_,i)=>[...new Set(list.flatMap(a=>a[i]))].sort((a,b)=>a-b));}
export function matchVerse(compiled,catalog,meter){
 if(compiled.some(c=>c.status!=='compiled'))return {status:'unsupported',reason:compiled.find(c=>c.status!=='compiled').reason};
 const spec=catalog[meter];if(!spec)throw Error('Unknown catalog meter');
 const a=matchCompiledPartial(compiled[0],{meter,half:'sadr',patternList:spec.sadr,returnPatterns:true}),b=matchCompiledPartial(compiled[1],{meter,half:'ajuz',patternList:spec.ajuz,returnPatterns:true});
 if(a.status==='unsupported'||b.status==='unsupported')return {status:'unsupported',reason:a.reason??b.reason};
 if(a.status!=='matched'||b.status!=='matched')return {status:'no-match'};
 const left=new Set(),right=new Set();
 for(const p of Object.keys(a.patterns))for(const q of spec.links.get(p)??[])if(Object.hasOwn(b.patterns,q)){left.add(p);right.add(q);}
 if(!left.size)return {status:'no-match'};
 return {status:'matched',compatible:[union([...left].map(p=>a.patterns[p])),union([...right].map(q=>b.patterns[q]))],patterns:[left.size,right.size]};
}

import { packedPatterns } from "./bohor-data.js";
let packedCatalog;
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function decodeBits(text) {
    const bytes = new Uint8Array(Math.floor(text.replace(/=+$/u, "").length * 6 / 8));
    let acc = 0, bits = 0, pos = 0;
    for (const c of text.replace(/=+$/u, "")) {
        const v = alphabet.indexOf(c); if (v < 0) throw Error("Invalid bitset");
        acc = (acc << 6) | v; bits += 6;
        if (bits >= 8) { bits -= 8; bytes[pos++] = (acc >> bits) & 255; }
    }
    return bytes;
}
export function getPackedCatalog() {
    if (packedCatalog) return packedCatalog;
    const out = {};
    for (const [meter, [left, right, encoded]] of Object.entries(packedPatterns)) {
        const decode = s => s.split(".").map(p => parseInt(p, 36).toString(2));
        const sadr = decode(left), ajuz = decode(right), bits = decodeBits(encoded);
        if (bits.length !== Math.ceil(sadr.length * ajuz.length / 8)) throw Error("Invalid catalog dimensions");
        const indices = new Map(sadr.map((p, i) => [p, i]));
        out[meter] = { sadr, ajuz, links: { get(p) {
            const i = indices.get(p);
            if (i === undefined) return [];
            return ajuz.filter((_, j) => {
                const k = i * ajuz.length + j;
                return bits[k >> 3] & (1 << (k & 7));
            });
        } } };
    }
    return packedCatalog = out;
}
