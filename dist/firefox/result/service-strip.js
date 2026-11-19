/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
import { ResultComponent } from "./component.js";

export class ServiceStrip extends ResultComponent {
  constructor({ document = globalThis.document, onSelect }) {
    super(document);
    this.element = document.getElementById("service-strip");
    this.listen(this.element, "click", event => {
      const button = event.target?.closest?.(".service-chip");
      if (!button || !this.element.contains(button)) return;
      event.preventDefault();
      onSelect(button.dataset.serviceKey);
    });
  }

  append(service) {
    const button = this.document.createElement("button");
    button.type = "button";
    button.className = "service-chip";
    button.textContent = service.chipLabel;
    button.dataset.serviceKey = service.key;
    button.title = service.groupTitle + ": " + service.title;
    button.setAttribute("aria-selected", "false");
    this.element.appendChild(button);
    return button;
  }
}
