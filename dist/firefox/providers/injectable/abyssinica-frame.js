(function (global) {
  if (global.top === global) {
    return;
  }

  const root = global.document.documentElement;
  if (!root) {
    return;
  }
  const marker = "data-aynayn-abyssinica-frame";
  if (root.getAttribute && root.getAttribute(marker)) {
    return;
  }
  if (root.setAttribute) {
    root.setAttribute(marker, "true");
  }

  const api = global.browser || global.chrome;
  if (!api || !api.runtime || !api.runtime.getURL) {
    return;
  }

  const script = global.document.createElement("script");
  script.src = api.runtime.getURL(
    "providers/injectable/abyssinica-frame-main.js"
  );
  script.async = false;
  script.onload = script.onerror = function () {
    script.remove();
  };
  root.appendChild(script);
})(window);
