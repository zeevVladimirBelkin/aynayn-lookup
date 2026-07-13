(function () {
  const rawApi = typeof browser !== "undefined" ? browser : chrome;
  const extensionOrigin = String(rawApi.runtime.getURL("")).replace(/\/$/, "");
  let activeRunId = 0;

  function finiteNumber(value, fallback) {
    const number = Number(value);
    return isFinite(number) ? number : fallback;
  }

  function scrollTarget(rule) {
    const selector = rule.toSelector || rule.scrollToSelector;
    if (selector) {
      try {
        return document.querySelector(selector);
      } catch (error) {
        return null;
      }
    }

    const elementId = rule.toElementId || rule.scrollToElement;
    if (elementId) {
      return document.getElementById(elementId);
    }

    const className = rule.toClassName || rule.scrollToClass;
    if (className) {
      const matches = document.getElementsByClassName(className);
      return matches && matches.length ? matches[0] : null;
    }

    const tagName = rule.toTagName || rule.scrolltoTag;
    if (tagName) {
      const matches = document.getElementsByTagName(tagName);
      return matches && matches.length ? matches[0] : null;
    }

    return document.documentElement || document.body;
  }

  function applyZoom(rule) {
    if (!rule.zoom) {
      return;
    }

    const zoom = Math.max(0.5, 1 + finiteNumber(rule.zoom, 0));
    const root = document.documentElement || document.body;
    if (root && root.style) {
      root.style.zoom = String(zoom);
    }
    if (document.body && document.body.style) {
      document.body.style.zoom = String(zoom);
    }
  }

  function maximumScrollX() {
    const root = document.documentElement || document.body;
    const body = document.body;
    const viewportWidth = window.innerWidth || (root ? root.clientWidth : 0) || 0;
    const scrollWidth = Math.max(root ? root.scrollWidth || 0 : 0, body ? body.scrollWidth || 0 : 0);
    return Math.max(0, scrollWidth - viewportWidth);
  }

  function targetPageY(target, rule) {
    const rect = target.getBoundingClientRect();
    const pageY = window.pageYOffset ||
      (document.documentElement ? document.documentElement.scrollTop || 0 : 0) ||
      (document.body ? document.body.scrollTop || 0 : 0);
    const topMargin = Math.max(0, finiteNumber(rule.targetTopMargin, 0));
    return Math.max(0, rect.top + pageY - topMargin);
  }

  function pollForScrollTarget(rule) {
    const runId = ++activeRunId;
    const startedAt = Date.now();
    const retryIntervalMs = Math.max(10, finiteNumber(rule.targetRetryIntervalMs, 200));
    const waitMs = Math.max(0, finiteNumber(rule.targetWaitMs, 2000));

    function poll() {
      if (runId !== activeRunId) {
        return;
      }

      const target = scrollTarget(rule);
      if (target) {
        applyZoom(rule);
        const x = rule.right || rule.scrollRight ? maximumScrollX() : 0;
        window.scrollTo(x, targetPageY(target, rule));
        return;
      }

      const elapsedMs = Date.now() - startedAt;
      if (elapsedMs < waitMs) {
        setTimeout(poll, Math.min(retryIntervalMs, waitMs - elapsedMs));
      }
    }

    poll();
  }

  window.addEventListener("message", function (event) {
    const message = event.data;
    if (
      event.source !== window.parent ||
      event.origin !== extensionOrigin ||
      !message ||
      message.type !== "aynayn-direct-frame-scroll" ||
      !message.scrollRule
    ) {
      return;
    }

    pollForScrollTarget(message.scrollRule);
  }, false);
})();
