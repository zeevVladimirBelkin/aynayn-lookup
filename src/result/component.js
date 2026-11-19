/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
export class ResultComponent {
  constructor(document) {
    this.document = document;
    this.window = document?.defaultView || globalThis.window;
    this.cleanups = [];
    this.disposed = false;
    // Event callbacks retain their component when supplied to browser APIs.
    for (const name of Object.getOwnPropertyNames(Object.getPrototypeOf(this))) {
      if (name !== "constructor" && typeof this[name] === "function") {
        this[name] = this[name].bind(this);
      }
    }
  }

  listen(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    this.cleanups.push(() => target.removeEventListener?.(type, handler, options));
  }

  dispose() {
    this.disposed = true;
    for (const cleanup of this.cleanups.splice(0).reverse()) cleanup();
  }
}
