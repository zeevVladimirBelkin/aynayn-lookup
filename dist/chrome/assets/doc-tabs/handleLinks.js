/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( http://zeevbelkin.com ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/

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
