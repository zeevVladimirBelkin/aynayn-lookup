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
import {compileWord,matchReadings,prosodicWord} from './scanner.js';
const A='\u0627',M='\u0649',WASL='\u0671',W='\u0648',Y='\u064a',L='\u0644',SH='\u0651',S='\u0652',DA='\u0670';
const short=['\u064e','\u064f','\u0650'],tanwin=['\u064b','\u064c','\u064d'];
const vowel=m=>short.includes(m)||tanwin.includes(m)||m===S||m===DA;
function choices(b,marks,i){
 const c=b[i],m=marks[i],last=i===b.length-1;
 if(m.length){
  // An explicit short vowel or sukun is not changed. Missing vowel on a
  // written shadda is a separate ambiguity.
  if(m.includes(SH)&&!m.some(vowel))return [...short,...(last?tanwin:[])].map(v=>[...m,v]);
  return [m];
 }
 if(c===A&&(i===0||i===1&&/^[\u0648\u0641\u0628\u0643]$/u.test(b[0])))return [[],[short[1]],[short[2]]];
 if(c===A||c===M||c===WASL)return [[]]; // orthographic carrier/wasl
 const v=[...short,...(last?tanwin:[]),...(i===b.length-2&&b[i+1]===A?[tanwin[0]]:[])];
 const a=[[S],...v.map(x=>[x]),...v.map(x=>[SH,x])];
 // Empty is distinct for a long vowel, a silent carrier, or article lam.
 if(c===W||c===Y||c===L)a.unshift([]);
 return a;
}
function signature(c){return c.wasl+':'+c.bits+':'+Boolean(c.sila);}
export function completePartialWord(pointed,{maxAssignments=4096,maxPatterns=128,budget}={}){
 let w;try{w=prosodicWord(pointed);}catch{return {status:'unsupported',reason:'invalid-word'};}
 if(!w.bare.length||w.bare.length>64)return {status:'unsupported',reason:'word-limit'};
 const options=w.marks.map((_,i)=>choices(w.bare,w.marks,i));
 const count=options.reduce((n,a)=>n*a.length,1);
 if(count>maxAssignments)return {status:'unsupported',reason:'assignment-limit',assignments:count};
 if(budget){if(count>budget.remaining)return {status:'unsupported',reason:'request-budget'};budget.remaining-=count;}
 const forms=new Map(),parts=[];
 function visit(i){
  if(i===options.length){
   const s=parts.join('').normalize('NFC'),c=compileWord(s);
   if(c){const k=signature(c);if(!forms.has(k))forms.set(k,s);}
   return;
  }
  for(const m of options[i]){parts.push(w.bare[i]+m.join(''));visit(i+1);parts.pop();}
 }
 visit(0);
 if(!forms.size||forms.size>maxPatterns)return {status:'unsupported',reason:forms.size?'pattern-limit':'no-compiled-completion',assignments:count,patterns:forms.size};
 return {status:'compiled',forms:[...forms.values()],assignments:count,patterns:forms.size};
}
// Each supplied reading remains a separate choice; completions with the same
// phonetic signature are merged without dropping original candidate IDs.
export function compilePartialReadings(words,options={}){
 if(!Array.isArray(words)||!words.length||words.length>40||words.some(a=>!Array.isArray(a)||!a.length||a.length>128))return {status:'unsupported',reason:'input-limit'};
 const pools=[],owners=[];
 for(const a of words){
  const merged=new Map();
  for(const [j,w] of a.entries()){
   const cacheKey=JSON.stringify([w,options.maxAssignments??4096,options.maxPatterns??128]);
   const r=options.cache?.get(cacheKey)??completePartialWord(w,options);
   if(options.cache&&!options.cache.has(cacheKey))options.cache.set(cacheKey,r);
   if(r.status!=='compiled')return {status:'unsupported',reason:r.reason};
   for(const s of r.forms){
    const key=signature(compileWord(s));let e=merged.get(key);
    if(!e){e={form:s,owners:[]};merged.set(key,e);}
    if(!e.owners.includes(j))e.owners.push(j);
   }
  }
  if(merged.size>128)return {status:'unsupported',reason:'merged-pattern-limit'};
  const entries=[...merged.values()];pools.push(entries.map(e=>e.form));owners.push(entries.map(e=>e.owners));
 }
 return {status:'compiled',pools,owners};
}
export function matchCompiledPartial(compiled,options){
 if(compiled.status!=='compiled')return compiled;
 const {pools,owners}=compiled;
 const r=matchReadings(pools,options);
 if(r.status!=='matched')return r;
 const toOwners=compatible=>compatible.map((ids,i)=>[...new Set(ids.flatMap(j=>owners[i][j]))].sort((a,b)=>a-b));
 return {...r,compatible:toOwners(r.compatible),...(r.patterns?{patterns:Object.fromEntries(Object.entries(r.patterns).map(([pattern,ids])=>[pattern,toOwners(ids)]))}:{})};
}

export function matchPartialReadings(words,options={}){
 return matchCompiledPartial(compilePartialReadings(words,options),options);
}
