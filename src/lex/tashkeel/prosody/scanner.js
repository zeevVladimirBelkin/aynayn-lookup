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
import {tashkeelWord} from '../model.js';
function parsePointed(text){const w=tashkeelWord(text);if(!w)throw Error('Invalid Arabic word');return w;}
// 1 = moving consonant, 0 = resting consonant; a long vowel contributes 10.
// The grammar is intentionally a subset of the classical full meters.
const feet={
 faul:['11010','1101'],
 mafail:['1101010','110110','110101'],
 mustafil:['1010110','110110','101110','11110'],
 fail:['10110','1110'],
 mutafail:['1110110','1010110','110110','101110'],
 mutaq:['11010','1101'],
};
export const METERS=Object.freeze({
 tawil:{sadr:[feet.faul,feet.mafail,feet.faul,['110110','1101010']],ajuz:[feet.faul,feet.mafail,feet.faul,['1101010','110110','11010']]},
 basit:{sadr:[feet.mustafil,feet.fail,feet.mustafil,['1110','1010']],ajuz:[feet.mustafil,feet.fail,feet.mustafil,['1110','1010']]},
 kamil:{sadr:[feet.mutafail,feet.mutafail,['1110110','1010110','111010','101010','1110','1010']],ajuz:[feet.mutafail,feet.mutafail,['1110110','1010110','111010','101010','1110','1010']]},
 rajaz:{sadr:[feet.mustafil,feet.mustafil,feet.mustafil],ajuz:[feet.mustafil,feet.mustafil,[...feet.mustafil,'101010','11010']]},
 mutaqarib:{sadr:[feet.mutaq,feet.mutaq,feet.mutaq,['11010','110','1101']],ajuz:[feet.mutaq,feet.mutaq,feet.mutaq,['11010','110','10','1100']]},
});
const A='\u0627',W='\u0648',Y='\u064a',M='\u0649',L='\u0644',WASL='\u0671',S='\u0652',SH='\u0651',F='\u064e',D='\u064f',K='\u0650',DA='\u0670';
const short=new Set([F,D,K]),tanwin=new Map([['\u064b',F],['\u064c',D],['\u064d',K]]);
const sun=new Set([...'\u062a\u062b\u062f\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637\u0638\u0644\u0646']);
const allowed=new Set([...short,...tanwin.keys(),S,SH,DA]);
const letter=/^[\u0621-\u063a\u0641-\u064a\u0671]$/u;
function vowel(ms){const vs=ms.filter(m=>short.has(m)||tanwin.has(m)||m===S);return vs.length===1?vs[0]:null;}
function valid(ms){return ms.every(m=>allowed.has(m))&&new Set(ms).size===ms.length&&ms.filter(m=>short.has(m)||tanwin.has(m)||m===S).length<=1&&!(ms.includes(S)&&ms.includes(SH));}
function longCarrier(ch,v){return ch===A&&v===F||ch===M&&v===F||ch===W&&v===D||ch===Y&&v===K;}
// Normalize only the phonetic view, never the source spelling or gold.
export function prosodicWord(pointed){
 const w=parsePointed(pointed),i=w.bare.length-1;
 if(i>0&&w.bare[i]===A&&w.marks[i].length===1&&w.marks[i][0]==='\u064b'){
  const prev=w.marks[i-1];if(prev.some(m=>m!==SH&&m!=='\u064b'))throw Error('Conflicting accusative tanwin');
  w.marks[i-1]=[...new Set([...prev,'\u064b'])];w.marks[i]=[];
 }
 return w;
}
// L = removable long-vowel carrier, N = tanwin, 0/1 otherwise.
// Unmarked non-carriers, unsupported spellings or missing shadda abstain.
export function compileWord(pointed){
 let w;try{w=prosodicWord(pointed);}catch{return null;}
 const {bare:b,marks:m}=w;if(!b.length||b.length>64||[...b].some(c=>!letter.test(c))||m.some(ms=>!valid(ms)))return null;
 // Conventional unprinted dagger alif in these fixed spellings.
 // Do not replace an explicit competing vowel.
 const stem=b.replace(/^[\u0648\u0641]?([\u0628\u0643\u0644])?(?=(?:\u0630\u0644\u0643|\u0644\u0643\u0646))/u,'');
 if(/^(?:\u0630\u0644\u0643(?:\u0645\u0627?|\u0646)?|\u0644\u0643\u0646)$/u.test(stem)){
  const k=b.length-stem.length;if(vowel(m[k])===F&&!m[k].includes(DA))m[k]=[...m[k],DA];
 }
 let bits='',previous=null,wasl=false,finalVowel=null;
 for(let i=0;i<b.length;i++){
  const c=b[i],ms=m[i],v=vowel(ms),next=b[i+1],nextMarks=m[i+1]??[];
  // Silent alif in accusative tanwin and plural -u. Require explicit evidence.
  if(i===b.length-1&&c===A&&!ms.length&&(tanwin.get(previous)===F||b[i-1]===W&&bits.endsWith('L')))continue;
  // Article (including explicit clitic vowels), or explicitly written wasla.
  // Ordinary unmarked initial alif other than article is ambiguous.
  const prefix=i===0||i===1&&/^[\u0648\u0641\u0628\u0643]$/u.test(b[0])&&short.has(vowel(m[0]));
  if((c===A||c===WASL)&&prefix&&next===L&&i+2<b.length&&!ms.includes(SH)&&(!ms.length||v===F)){
   if(i===0)wasl=true;else if(!bits.endsWith('1'))return null;
   // A wasl onset is stored separately; inside a word it is elided.
   const after=b[i+2],am=m[i+2];
   if(m[i+1].includes(SH)){// alladhi and similar spelled with a doubled lam
    if(!/^[\u0630\u062a]$/u.test(after)||!short.has(vowel(m[i+1])))return null;
   }else if(sun.has(after)){
    if(!am.includes(SH))return null;
    i++; // assimilated article lam; following shadda supplies the coda
   }else{
    if(m[i+1].length&&vowel(m[i+1])!==S)return null;
    bits+='0';i++;
   }
   previous=null;continue;
  }
  if(c===WASL||c===A&&(v===K||v===D)&&prefix){
   if(!prefix||ms.includes(SH)||ms.some(x=>!short.has(x)))return null;
   if(i===0)wasl=true;else if(!bits.endsWith('1'))return null;
   previous=null;continue;
  }
  if(c===A&&i===0)return null;
  if(c==='\u0622'){
   if(ms.length)return null;bits+='1L';previous=null;finalVowel=null;continue;
  }
  if(!ms.length&&longCarrier(c,previous)){
   bits+='L';previous=null;finalVowel=null;continue;
  }
  if(!ms.length)return null;
  if(c===A||c===M)return null;
  if(ms.includes(SH))bits+='0';
  if(v===S){bits+='0';previous=null;finalVowel=null;continue;}
  if(ms.includes(DA)){
   if(v&&v!==F)return null;
   bits+='1L';previous=null;finalVowel=null;continue;
  }
  if(tanwin.has(v)){
   // tanwin before orthographic accusative alif is handled above.
   if(i!==b.length-1&&!(tanwin.get(v)===F&&i===b.length-2&&next===A&&!nextMarks.length))return null;
   bits+='1N';previous=v;finalVowel=v;continue;
  }
  if(!short.has(v))return null;
  bits+='1';previous=v;finalVowel=v;
 }
 if(!bits.length||bits[0]!=='1'&&!wasl)return null;
 // In verse, ha of a pronominal suffix can receive sila. Without a
 // morphological proof allow both quantities for final ha between vowels.
 // This is an over-approximation, not a decision that ha is a suffix.
 const sila=b.endsWith('\u0647')&&bits.endsWith('11')&&short.has(finalVowel)&&!m.at(-1).includes(SH);
 return {bits,wasl,finalVowel,...(sila?{sila:true}:{})};
}
const normalize=s=>s.replace(/[LN]/g,'0');
function boundary(previous,next){
 if(!previous)return [next.wasl?'1':''];
 let p=previous.tail,head='';
 if(p==='H')return next.bits[0]==='1'?['1','10']:['1'];
 if(next.wasl&&next.bits[0]==='0'){
  if(p==='L')p=''; // long carrier elided before a resting consonant
  else if(p==='N')p='1'; // liaison nun receives a short vowel
  else if(p==='0')p='1'; // liaison vowel prevents two resting consonants
 }
 return [normalize(p)+head];
}
function endings(tail,mode){
 // At hemistich end: lengthened final short vowel or pausal coda.
 // Both are admitted by default. The preceding bit(s) already belong to
 // the trie prefix, so pause of a final tanwin is deliberately unsupported.
 if(tail==='1'||tail==='H')return mode==='pause'?['0']:mode==='lengthen'?['10']:['10','0'];
 if(tail==='N')return mode==='pause'?[]:['0'];
 return ['0'];
}
function patterns(feet){let a=[''];for(const f of feet)a=a.flatMap(p=>f.map(q=>p+q));return [...new Set(a)];}
function trie(patternList){
 const nodes=[{next:{},end:false}];for(const p of patternList){let at=0;for(const ch of p){if(nodes[at].next[ch]===undefined){nodes[at].next[ch]=nodes.length;nodes.push({next:{},end:false});}at=nodes[at].next[ch];}nodes[at].end=true;nodes[at].pattern=p;}
 return nodes;
}
function step(nodes,at,s){for(const c of s){at=nodes[at].next[c];if(at===undefined)return null;}return at;}
export function meterPatterns(meter,half='sadr'){
 if(!Object.hasOwn(METERS,meter)||!['sadr','ajuz','either'].includes(half))throw Error('Unknown meter or half');
 return [...new Set((half==='either'?['sadr','ajuz']:[half]).flatMap(h=>patterns(METERS[meter][h])))];
}
// Layered DP over meter trie positions and a delayed boundary symbol.
// Each state retains the union of word-alternative IDs from paths reaching
// it; states share all future behavior. No Cartesian product of readings.
const patternTries=new WeakMap();
function catalogTrie(list){
 if(!Array.isArray(list)||!list.length||list.length>10000||list.some(p=>typeof p!=='string'||p.length>80||!/^1[01]*$/u.test(p)))throw Error('Invalid external pattern list');
 let t=patternTries.get(list);if(!t){t=trie(list);patternTries.set(list,t);}return t;
}
export function matchReadings(words,{meter,half='sadr',ending='either',maxStates=4096,patternList=null,returnPatterns=false}={}){
 if((!patternList&&!Object.hasOwn(METERS,meter))||!['sadr','ajuz','either'].includes(half)||!['either','pause','lengthen'].includes(ending))throw Error('Explicit supported meter, half and ending required');
 const fail=(reason,extra={})=>({status:'unsupported',reason,...extra});
 if(!Array.isArray(words)||!words.length||words.length>40||words.some(a=>!Array.isArray(a)||!a.length||a.length>128))return fail('input-limit');
 const compiled=words.map(a=>a.map(compileWord));
 if(compiled.some(a=>a.some(c=>!c)))return fail('unresolved-pronunciation');
 const nodes=patternList?catalogTrie(patternList):trie(meterPatterns(meter,half));
 let states=new Map([['0:',{at:0,tail:'',trace:new Set()}]]),peak=1;
 for(let i=0;i<compiled.length;i++){
  const next=new Map();
  for(const p of states.values())for(const [j,c] of compiled[i].entries()){
   for(const prefix of boundary(i?p:null,c)){
    const at=step(nodes,p.at,prefix+normalize(c.bits.slice(0,-1)));if(at===null)continue;
    const tail=c.sila?'H':c.bits.at(-1),key=at+':'+tail;
    let q=next.get(key);if(!q){q={at,tail,trace:new Set()};next.set(key,q);}
    for(const t of p.trace)q.trace.add(t);q.trace.add(i+':'+j);
   }
  }
  if(next.size>maxStates)return fail('state-limit',{peak});
  states=next;peak=Math.max(peak,states.size);if(!states.size)break;
 }
 const accepted=new Set(),byPattern=new Map();let acceptingStates=0;
 for(const p of states.values()){
  const matches=endings(p.tail,ending).map(e=>step(nodes,p.at,e)).filter(n=>n!==null&&nodes[n].end);
  if(!matches.length)continue;acceptingStates++;for(const k of p.trace)accepted.add(k);
  if(returnPatterns)for(const n of matches){const pattern=nodes[n].pattern;let trace=byPattern.get(pattern);if(!trace){trace=new Set();byPattern.set(pattern,trace);}for(const k of p.trace)trace.add(k);}
 }
 const toCompatible=trace=>words.map((a,i)=>a.map((_,j)=>j).filter(j=>trace.has(i+':'+j)));
 return {status:acceptingStates?'matched':'no-match',meter,half,peak,acceptingStates,compatible:toCompatible(accepted),...(returnPatterns?{patterns:Object.fromEntries([...byPattern].map(([pattern,trace])=>[pattern,toCompatible(trace)]))}:{})};
}
export function scanPointed(text,options){
 return matchReadings(text.trim().split(/\s+/u).map(w=>[w]),options);
}
