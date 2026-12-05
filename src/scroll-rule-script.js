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
(function (global) {
  var legacyUtilsSource = null;
  var legacyUtilsSourcePromise = null;

  function runtimeApi() {
    return global.browser || global.chrome;
  }

  function legacyUtilsUrl() {
    var api = runtimeApi();
    return api && api.runtime && api.runtime.getURL
      ? api.runtime.getURL("legacy/utils.js")
      : "legacy/utils.js";
  }

  function scrollRuleScriptUrl() {
    var api = runtimeApi();
    return api && api.runtime && api.runtime.getURL
      ? api.runtime.getURL("scroll-rule-script.js")
      : "scroll-rule-script.js";
  }

  function escapeScriptAttribute(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
  }

  function escapeInlineScript(source) {
    return String(source || "").replace(/<\/script/gi, "<\\/script");
  }

  function loadLegacyUtilsSource() {
    if (legacyUtilsSource !== null) {
      return Promise.resolve(legacyUtilsSource);
    }

    if (legacyUtilsSourcePromise) {
      return legacyUtilsSourcePromise;
    }

    if (!global.fetch) {
      legacyUtilsSource = "";
      return Promise.resolve(legacyUtilsSource);
    }

    legacyUtilsSourcePromise = global.fetch(legacyUtilsUrl()).then(
      function (response) {
        if (!response || (!response.ok && response.status !== 0)) {
          throw new Error("Unable to load legacy/utils.js");
        }
        return response.text();
      }
    ).then(
      function (source) {
        legacyUtilsSource = String(source || "");
        return legacyUtilsSource;
      },
      function () {
        legacyUtilsSource = "";
        return legacyUtilsSource;
      }
    );

    return legacyUtilsSourcePromise;
  }

  function buildLegacyUtilsScriptTag() {
    return "<script src=\"" + escapeScriptAttribute(legacyUtilsUrl()) + "\"><\/script>";
  }

  function runScrollAndZoom(scrollRule) {
    console.log('aynayn:runScrollAndZoom');
    console.log({tag:'aynayn:runScrollAndZoom', scrollRule:scrollRule});

    var opts = {};
    var source = scrollRule || {};
    var name;

    for (name in source) {
      if (Object.prototype.hasOwnProperty.call(source, name)) {
        opts[name] = source[name];
      }
    }

    if (typeof opts.scrollRight === "undefined") opts.scrollRight = opts.right;
    if (typeof opts.scrollDown === "undefined") opts.scrollDown = opts.down;
    if (typeof opts.scrollCenter === "undefined") opts.scrollCenter = opts.center;
    if (typeof opts.scrollToElement === "undefined") opts.scrollToElement = opts.toElementId;
    if (typeof opts.scrollToLink === "undefined") opts.scrollToLink = opts.toLinkHref;
    if (typeof opts.scrollToLinkThatBegins === "undefined") opts.scrollToLinkThatBegins = opts.toLinkPrefix;
    if (typeof opts.scrollToImgBottom === "undefined") opts.scrollToImgBottom = opts.toImageSrcBottom;
    if (typeof opts.scrolltoTag === "undefined") opts.scrolltoTag = opts.toTagName;
    if (typeof opts.scrollToClass === "undefined") opts.scrollToClass = opts.toClassName;
    if (typeof opts.scrollToXpath === "undefined") opts.scrollToXpath = opts.toXpath;
    if (typeof opts.scrollToName === "undefined") opts.scrollToName = opts.toName;
    if (typeof opts.scrollTimeout === "undefined") opts.scrollTimeout = opts.timeoutMs;

    var targetWaitMs = Number(opts.targetWaitMs);
    if (!isFinite(targetWaitMs) || targetWaitMs < 0) targetWaitMs = 2000;
    var targetRetryIntervalMs = Number(opts.targetRetryIntervalMs);
    if (!isFinite(targetRetryIntervalMs) || targetRetryIntervalMs <= 0) targetRetryIntervalMs = 200;

    var doc = document;
    var win = window;
    var newbrowser = { _com_zeevbelkin_data: { done: false } };
    var nodeFound = true;

    function calcZoom(currentZoom, factor) {
      var current = Number(currentZoom);
      var next = (current > 0 ? current : 1) + Number(factor || 0);
      return next > 0 ? next : 0.5;
    }

    function changeZoom(factor,browser) {
      var root = doc.documentElement || doc.body;
      var body = doc.body;
      var zoom = Math.round(calcZoom(1, factor) * 100) / 100;

      try {
        if (root && root.style) {
          root.style.zoom = String(zoom);
        }
        if (body && body.style) {
          body.style.zoom = String(zoom);
        }
      } catch (x) {
        try {
          if (body && body.style) {
            body.style.transformOrigin = "0 0";
            body.style.transform = "scale(" + String(zoom) + ")";
          }
        } catch (xx) {
        }
      }
    }

    function maxScrollX() {
      if (typeof win.scrollMaxX === "number") {
        return win.scrollMaxX;
      }
      var body = doc.body;
      var root = doc.documentElement || body;
      var viewportWidth = win.innerWidth || (root ? root.clientWidth : 0) || 0;
      var scrollWidth = Math.max(root ? root.scrollWidth || 0 : 0, body ? body.scrollWidth || 0 : 0);
      return Math.max(0, scrollWidth - viewportWidth);
    }

    function maxScrollY() {
      if (typeof win.scrollMaxY === "number") {
        return win.scrollMaxY;
      }
      var body = doc.body;
      var root = doc.documentElement || body;
      var viewportHeight = win.innerHeight || (root ? root.clientHeight : 0) || 0;
      var scrollHeight = Math.max(root ? root.scrollHeight || 0 : 0, body ? body.scrollHeight || 0 : 0);
      return Math.max(0, scrollHeight - viewportHeight);
    }

    function hideNode(nid,counter) {
      if (com.zeevbelkin.utils.isArray(nid)) {
        for (var i=0; i<nid.length; i++) hideNode(nid[i]);
        return;
      }

      if (!counter) counter=0;
      var el=doc.getElementById(nid);
      if (el) {
        el.style.display='none';
      } else {
        if (counter<10) setTimeout(
          function() {
            hideNode(nid,counter+1);
          },
          400
        );
      }
    }

    function scrollAndZoom() {
      var aa;
      var el;
      var i;

      nodeFound = true;

      if (opts.zoom&&!newbrowser._com_zeevbelkin_data.done) {
        changeZoom(opts.zoom,newbrowser);
        newbrowser._com_zeevbelkin_data.done=true;
      }

      if (opts.doNotDisplayNode) {
        hideNode(opts.doNotDisplayNode);
      }

      if (opts.suppressTargetBlank) {
        aa = doc.getElementsByTagName("a");
        nodeFound = false;
        if (aa) {
          for (i = 0; i < aa.length; i += 1) {
            el = aa[i];
            if (el.getAttribute("target") === "_blank") {
              el.removeAttribute("target");
            }
          }
        }
      }

      if (opts.suppressUglyFace) {
        var face=doc.getElementById('siteNotice');
        face.style.display='none';
        nodeFound = false;
      }

      if (
        opts.scrollRight || opts.scrollDown ||
        opts.scrollCenter || opts.scrollToElement ||
        opts.scrollToLink || opts.scrollToImgBottom ||
        opts.scrollToLinkThatBegins || opts.scrolltoTag ||
        opts.scrollToClass || opts.scrollToXpath ||
        opts.scrollToName
      ) {
        var smx=win.scrollMaxX,
            smy=win.scrollMaxY;
        if (typeof smx !== "number") smx = maxScrollX();
        if (typeof smy !== "number") smy = maxScrollY();
        var x = opts.scrollRight ? smx : 0;
        var y = opts.scrollDown ? smy : 0;

        if (opts.scrollCenter) x = smx / 2;

        if (opts.scrollToName) {
          aa = doc.getElementsByName(opts.scrollToName);
          if (aa && aa.length > 0) {
            el = aa[0];
            y = com.zeevbelkin.utils.getElementXY(el).y;
          } else {
            nodeFound = false;
          }
        }

        if (opts.scrollToElement) {
          el = doc.getElementById(opts.scrollToElement);
          if (el) {
            y = com.zeevbelkin.utils.getElementXY(el).y;
          } else {
            nodeFound = false;
          }
        }

        if (opts.scrollToLink || opts.scrollToLinkThatBegins) {
          aa = doc.getElementsByTagName("a");
          nodeFound = false;
          if (aa) {
            for (i = 0; i < aa.length; i += 1) {
              var el=aa[i],hr=el.getAttribute("href");
              if (
                (opts.scrollToLink&&(hr==opts.scrollToLink))||
                (com.zeevbelkin.utils.startsWith(hr,opts.scrollToLinkThatBegins))
              ) {
                y = com.zeevbelkin.utils.getElementXY(el).y;
                nodeFound = true;
                break;
              }
            }
          }
        }

        if (opts.scrollToImgBottom) {
          aa = doc.getElementsByTagName("img");
          nodeFound = false;
          if (aa) {
            for (i = 0; i < aa.length; i += 1) {
              el = aa[i];
              if (el.getAttribute("src") === opts.scrollToImgBottom) {
                y = com.zeevbelkin.utils.getElementXY(el).y+el.height;
                nodeFound = true;
                break;
              }
            }
          }
        }

        if (opts.scrolltoTag) {
          aa = doc.getElementsByTagName(opts.scrolltoTag);
          if (aa && aa.length) {
            y = com.zeevbelkin.utils.getElementXY(aa[0]).y;
            nodeFound = true;
          } else {
            nodeFound = false;
          }
        }

        if (opts.scrollToXpath) {
          var els = com.zeevbelkin.utils.html.evaluateXPathDoc(doc, opts.scrollToXpath);
          if (els && els.length && com.zeevbelkin.utils.isHtmlElement(els[0])) {
            el = els[0];
            y = com.zeevbelkin.utils.getElementXY(el).y;
          } else {
            nodeFound = false;
          }
        }

        if (opts.scrollToClass) {
          try {
            aa = doc.getElementsByClassName(opts.scrollToClass);
            nodeFound = false;
            if (aa && aa.length > 0) {
              el = aa[0];
              y = com.zeevbelkin.utils.getElementXY(el).y;
              nodeFound = true;
            }
          } catch (qqqq) {
          }
        }

        if (nodeFound) {
          var scroll_t = opts.scrollTimeout ? opts.scrollTimeout : 1;
          setTimeout(
            function () {
              win.scrollTo(x, y);
            },
            scroll_t
          );
        }
      }

      opts._nodeFound = nodeFound;
    }

    function handleFound(startedAt) {
      nodeFound = true;
      try {
        scrollAndZoom();
      } catch (x) {
      }

      var remainingWaitMs = targetWaitMs - (Date.now() - startedAt);
      if (!opts._nodeFound && remainingWaitMs > 0) {
        setTimeout(
          function () {
            handleFound(startedAt);
          },
          Math.min(targetRetryIntervalMs, remainingWaitMs)
        );
      }
    }

    function schedule() {
      handleFound(Date.now());
    }

    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", schedule, false);
      win.addEventListener("load", schedule, false);
    } else {
      schedule();
      win.addEventListener("load", schedule, false);
    }
  }

  function buildScrollRuleScript(scrollRule) {
    var attributes = " data-aynayn-embedded-bridge=\"1\"";
    var prefix = "";

    if (scrollRule) {
      var serializedRule = JSON.stringify(scrollRule).replace(/</g, "\\u003c");
      prefix = buildLegacyUtilsScriptTag();
      attributes += " data-aynayn-scroll-runner=\"1\" data-scroll-rule=\"" +
        escapeScriptAttribute(serializedRule) + "\"";
    }

    return prefix + "<script src=\"" + escapeScriptAttribute(scrollRuleScriptUrl()) +
      "\"" + attributes + "><\/script>";
  }

  function installEmbeddedFrameBridge(onScroll) {
    var doc = global.document;
    var script = doc && doc.currentScript ? doc.currentScript : null;
    var extensionOrigin;
    var lastSelection = null;

    if (
      !script ||
      !script.getAttribute ||
      script.getAttribute("data-aynayn-embedded-bridge") !== "1" ||
      !global.addEventListener
    ) {
      return;
    }

    var originMatch = String(script.src || "").match(/^([a-z][a-z0-9+.-]*:\/\/[^/]+)/i);
    if (!originMatch) {
      return;
    }
    extensionOrigin = originMatch[1];

    if (extensionOrigin.indexOf("chrome-extension://") === 0) {
      global.addEventListener("wheel", function (event) {
        if (event.ctrlKey && event.cancelable) {
          event.preventDefault();
        }
      }, { capture: true, passive: false });
    }

    function selectedTextFromActiveElement(element) {
      var tagName = element && element.tagName ? String(element.tagName).toLowerCase() : "";
      var inputType = element && element.type ? String(element.type) : "";
      var isTextInput = tagName === "textarea" ||
        (tagName === "input" && /^(search|text|url|tel|password)$/i.test(inputType));

      if (
        isTextInput &&
        typeof element.selectionStart === "number" &&
        typeof element.selectionEnd === "number" &&
        element.selectionStart !== element.selectionEnd
      ) {
        return String(element.value || "").substring(element.selectionStart, element.selectionEnd);
      }

      return "";
    }

    function readSelection() {
      var activeElementSelection = selectedTextFromActiveElement(doc.activeElement);
      var selection;

      if (activeElementSelection) {
        return activeElementSelection.replace(/\s+/g, " ").trim();
      }

      selection = global.getSelection ? global.getSelection().toString() : "";
      return String(selection || "").replace(/\s+/g, " ").trim();
    }

    function postSelection(force) {
      var selection = readSelection();

      if (!force && selection === lastSelection) {
        return;
      }
      lastSelection = selection;

      try {
        global.parent.postMessage({
          type: "aynayn-embedded-selection",
          selection: selection
        }, extensionOrigin);
      } catch (x) {
      }
    }

    function scheduleSelection(force) {
      if (typeof global.setTimeout === "function") {
        global.setTimeout(function () {
          postSelection(Boolean(force));
        }, 0);
        return;
      }
      postSelection(Boolean(force));
    }

    if (doc.addEventListener && global.parent && global.parent.postMessage) {
      doc.addEventListener("selectionchange", function () {
        scheduleSelection(false);
      }, true);
      doc.addEventListener("mouseup", function () {
        postSelection(false);
      }, true);
      doc.addEventListener("keyup", function () {
        postSelection(false);
      }, true);
      doc.addEventListener("mousedown", function (event) {
        if (event && event.button === 2) {
          postSelection(true);
        }
      }, true);
      doc.addEventListener("contextmenu", function () {
        postSelection(true);
      }, true);
      global.addEventListener("focus", function () {
        scheduleSelection(true);
      }, true);
      postSelection(true);
    }

    global.addEventListener("message", function (event) {
      var message = event.data;
      if (
        event.source !== global.parent ||
        event.origin !== extensionOrigin ||
        !message
      ) {
        return;
      }

      if (message.type === "aynayn-service-frame-back") {
        global.history.back();
        return;
      }

      if (
        message.type === "aynayn-embedded-frame-scroll" &&
        typeof onScroll === "function"
      ) {
        onScroll();
      }
    }, false);
  }

  function embeddedScrollRule() {
    var doc = global.document;
    var script = doc && doc.currentScript ? doc.currentScript : null;
    var serializedRule;

    if (!script || !script.getAttribute || script.getAttribute("data-aynayn-scroll-runner") !== "1") {
      return null;
    }

    serializedRule = script.getAttribute("data-scroll-rule");
    if (!serializedRule) {
      return null;
    }

    try {
      return JSON.parse(serializedRule);
    } catch (x) {
      return null;
    }
  }

  global.AynAynScrollRules = {
    buildScrollRuleScript: buildScrollRuleScript,
    loadLegacyUtilsSource: loadLegacyUtilsSource
  };

  var scrollRule = embeddedScrollRule();
  installEmbeddedFrameBridge(function () {
    if (scrollRule) {
      runScrollAndZoom(scrollRule);
    }
  });

  if (scrollRule) {
    runScrollAndZoom(scrollRule);
  }
})(globalThis);
