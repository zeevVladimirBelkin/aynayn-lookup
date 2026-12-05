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

/*
 *  This file works in a HTML context and never works in XUL !!!
 *
 */


(function() {
    function openTab(u) {
       location=u;
    }

    var incs=[];
 /*
 *   This function is used to load static HTML's from the add-on
 *   bundle ONLY. And works only in a browser (type='content')
*/
    function ayncHandleIncludes() {
       if (incs.length) {
            var el=incs.shift(), path=el.getAttribute('replace_with');
            var xhr = new XMLHttpRequest();
            xhr.open("GET", path, true);
            xhr.overrideMimeType('text/html; charset=Utf-8');
            xhr.onreadystatechange = function() {
                if (xhr.readyState == 4) {
                  var t=xhr.responseText;
                  if (t) {
                     el.innerHTML=t; // data loaded from the extension's bundled local files only
                     ayncHandleIncludes();
                  }
                  return;
                }
            }
            xhr.send(null);
       } else
         postProcess();
    }

    function postProcess() {
       var spans=document.getElementsByTagName('span');
       for (var i=0;i<spans.length;i++) {
           var el=spans[i];
           if (el.getAttribute('class')=='link') {
               var url=el.getAttribute('url');
               if (!url) {
                   var lj=el.getAttribute('lj');
                   if (lj) el.setAttribute('url',url="http://"+lj+".livejournal.com/");
                   else {
                       var ver=el.getAttribute('ver');
                       if (ver) {
                           el.setAttribute('url',url="http://zeevbelkin.com/aynayn/aynayn_"+ver+".xpi");
                           el.innerHTML="aynayn_"+ver+".xpi";
                       } else {
                           el.setAttribute('url',url=el.innerHTML);
                       }
                   }
               }
               if (url) {
                   el.onclick=function() {
                     openTab(this.getAttribute('url'));
                   }
               }
           }
       }
    }
    var p=document.getElementsByTagName('span');
    if (p) for (var i=0;i<p.length;i++) {
      var el=p[i],url=el.getAttribute('replace_with');
      if (url) incs.push(el);
    }
    ayncHandleIncludes();
})();
