(function (global) {
  function runScrollAndZoom(scrollRule) {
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

    var doc = document;
    var win = window;
    var nodeFound = true;

    function startsWith(text, prefix) {
      return Boolean(prefix) && String(text || "").indexOf(prefix) === 0;
    }

    function getElementXY(el) {
      var x = 0;
      var y = 0;
      var w = el.offsetWidth || 0;
      var h = el.offsetHeight || 0;
      var body = el.ownerDocument ? el.ownerDocument.body : doc.body;
      var current = el;

      while (current && current !== body) {
        x += current.offsetLeft || 0;
        y += current.offsetTop || 0;
        current = current.offsetParent;
      }

      if (!current && el.getBoundingClientRect) {
        var rect = el.getBoundingClientRect();
        x = rect.left + (win.pageXOffset || 0);
        y = rect.top + (win.pageYOffset || 0);
        w = rect.width || w;
        h = rect.height || h;
      }

      return { x: x, y: y, w: w, h: h };
    }

    function calcZoom(currentZoom, factor) {
      var current = Number(currentZoom);
      var next = (current > 0 ? current : 1) + Number(factor || 0);
      return next > 0 ? next : 0.5;
    }

    function changeZoom(factor) {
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

    function evaluateXPath(xpath) {
      try {
        var xpathResult = doc.evaluate(
          xpath,
          doc,
          null,
          XPathResult.FIRST_ORDERED_NODE_TYPE,
          null
        );
        return xpathResult ? xpathResult.singleNodeValue : null;
      } catch (x) {
        return null;
      }
    }

    function hideNode(nid) {
      var ids = Object.prototype.toString.call(nid) === "[object Array]" ? nid : [nid];
      for (var i = 0; i < ids.length; i += 1) {
        var el = doc.getElementById(ids[i]);
        if (el) {
          el.style.display = "none";
        }
      }
    }

    function scrollAndZoom() {
      var aa;
      var el;
      var i;

      nodeFound = true;

      if (opts.zoom && !opts._zoomDone) {
        changeZoom(opts.zoom);
        opts._zoomDone = true;
      }

      if (opts.doNotDisplayNode) {
        hideNode(opts.doNotDisplayNode);
      }

      if (opts.suppressTargetBlank) {
        aa = doc.getElementsByTagName("a");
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
        el = doc.getElementById("siteNotice");
        if (el) {
          el.style.display = "none";
        }
      }

      if (
        opts.scrollRight || opts.scrollDown ||
        opts.scrollCenter || opts.scrollToElement ||
        opts.scrollToLink || opts.scrollToImgBottom ||
        opts.scrollToLinkThatBegins || opts.scrolltoTag ||
        opts.scrollToClass || opts.scrollToXpath ||
        opts.scrollToName
      ) {
        var smx = maxScrollX();
        var smy = maxScrollY();
        var x = opts.scrollRight ? smx : 0;
        var y = opts.scrollDown ? smy : 0;

        if (opts.scrollCenter) x = smx / 2;

        if (opts.scrollToName) {
          aa = doc.getElementsByName(opts.scrollToName);
          if (aa && aa.length > 0) {
            el = aa[0];
            y = getElementXY(el).y;
          } else {
            nodeFound = false;
          }
        }

        if (opts.scrollToElement) {
          el = doc.getElementById(opts.scrollToElement);
          if (el) {
            y = getElementXY(el).y;
          } else {
            nodeFound = false;
          }
        }

        if (opts.scrollToLink || opts.scrollToLinkThatBegins) {
          aa = doc.getElementsByTagName("a");
          nodeFound = false;
          if (aa) {
            for (i = 0; i < aa.length; i += 1) {
              el = aa[i];
              var hr = el.getAttribute("href") || "";
              var resolved = el.href || "";
              if (
                (opts.scrollToLink && (hr === opts.scrollToLink || resolved === opts.scrollToLink)) ||
                startsWith(hr, opts.scrollToLinkThatBegins) ||
                startsWith(resolved, opts.scrollToLinkThatBegins)
              ) {
                y = getElementXY(el).y;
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
                y = getElementXY(el).y + (el.height || el.offsetHeight || 0);
                nodeFound = true;
                break;
              }
            }
          }
        }

        if (opts.scrolltoTag) {
          aa = doc.getElementsByTagName(opts.scrolltoTag);
          if (aa && aa.length) {
            y = getElementXY(aa[0]).y;
            nodeFound = true;
          } else {
            nodeFound = false;
          }
        }

        if (opts.scrollToXpath) {
          el = evaluateXPath(opts.scrollToXpath);
          if (el && el.nodeType === 1) {
            y = getElementXY(el).y;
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
              y = getElementXY(el).y;
              nodeFound = true;
            }
          } catch (qqqq) {
          }
        }

        var scroll_t = opts.scrollTimeout ? opts.scrollTimeout : 1;
        setTimeout(
          function () {
            win.scrollTo(x, y);
          },
          scroll_t
        );
      }

      opts._nodeFound = nodeFound;
    }

    function handleFound(counter) {
      try {
        scrollAndZoom();
      } catch (x) {
      }

      if (!opts._nodeFound && (!counter || counter < 10)) {
        setTimeout(
          function () {
            handleFound((counter || 0) + 1);
          },
          200
        );
      }
    }

    function schedule() {
      handleFound(0);
    }

    if (doc.readyState === "complete") {
      schedule();
    } else {
      win.addEventListener("load", schedule, false);
    }
  }

  function buildScrollRuleScript(scrollRule) {
    if (!scrollRule) {
      return "";
    }

    var serializedRule = JSON.stringify(scrollRule).replace(/</g, "\\u003c");
    return "<script>(" + runScrollAndZoom.toString() + ")(" + serializedRule + ");<\/script>";
  }

  global.AynAynScrollRules = {
    buildScrollRuleScript: buildScrollRuleScript
  };
})(globalThis);
