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
import { MIN_TRANSLIT_PANE_HEIGHT, MIN_BROWSER_PANE_HEIGHT, SPLITTER_KEYBOARD_STEP } from "./constants.js";
import { ResultComponent } from "./component.js";

export class ResultLayout extends ResultComponent {
  constructor({ document = globalThis.document, getServices } = {}) {
    super(document);
    const self = this;
    self.resultFrame = self.document.getElementById("result-frame");
    self.lookupPanel = self.document.getElementById("lookup-panel");
    self.serviceStrip = self.document.getElementById("service-strip");
    self.tabCaptionsBox = self.document.getElementById("tabCaptionsBox");
    self.dictVBox = self.document.getElementById("dict-vbox");
    self.dictHBox = self.document.getElementById("dictHBox");
    self.translitPane = self.document.querySelector(".translit-pane");
    self.paneSplitter = self.document.getElementById("pane-splitter");
    self.resultLayoutRoot = self.lookupPanel ? self.lookupPanel.querySelector(".result-layout") : null;
    self.serviceStripLayoutFrame = 0;
    self.serviceStripLayoutFollowupFrame = 0;
    self.serviceStripLayoutTimers = [];
    self.lastServiceStripLayout = null;
    self.getServices = getServices;
  }

  setBrowserPaneVisible(visible, onlineSourcesVisible) {
    this.resultLayoutRoot?.classList.toggle("result-layout--translit-only", !visible);
    this.resultLayoutRoot?.classList.toggle("result-layout--online-sources-hidden", !onlineSourcesVisible);
  }

  measuredHeight(element, fallback) {
    const self = this;
    if (!element) {
      return fallback;
    }

    const bounds = typeof element.getBoundingClientRect === "function"
      ? element.getBoundingClientRect()
      : null;
    const height = bounds && Number.isFinite(bounds.height) && bounds.height > 0
      ? bounds.height
      : Number(element.clientHeight);
    return Number.isFinite(height) && height > 0 ? height : fallback;
  }

  paneSplitterMaximumHeight() {
    const self = this;
    const upperHeight = self.measuredHeight(self.translitPane, MIN_TRANSLIT_PANE_HEIGHT);
    const lowerHeight = self.measuredHeight(self.dictVBox, MIN_BROWSER_PANE_HEIGHT);
    return Math.max(
      MIN_TRANSLIT_PANE_HEIGHT,
      upperHeight + lowerHeight - MIN_BROWSER_PANE_HEIGHT
    );
  }

  setTranslitPaneHeight(height, maximumHeight) {
    const self = this;
    const maximum = Math.max(MIN_TRANSLIT_PANE_HEIGHT, Math.round(maximumHeight));
    const boundedHeight = Math.min(
      maximum,
      Math.max(MIN_TRANSLIT_PANE_HEIGHT, Math.round(height))
    );

    self.translitPane.style.height = String(boundedHeight) + "px";
    self.paneSplitter.setAttribute("aria-valuemax", String(maximum));
    self.paneSplitter.setAttribute("aria-valuenow", String(boundedHeight));
    self.scheduleServiceStripLayout();
    return boundedHeight;
  }

  bindPaneSplitter() {
    const self = this;
    if (!self.paneSplitter || !self.translitPane || !self.dictVBox) {
      return;
    }

    let activePointerId = null;
    let dragStartY = 0;
    let dragStartHeight = 0;
    let dragMaximumHeight = MIN_TRANSLIT_PANE_HEIGHT;

    self.paneSplitter.setAttribute("aria-valuemin", String(MIN_TRANSLIT_PANE_HEIGHT));
    self.paneSplitter.setAttribute(
      "aria-valuenow",
      String(Math.round(self.measuredHeight(self.translitPane, MIN_TRANSLIT_PANE_HEIGHT)))
    );

    self.paneSplitter.addEventListener("pointerdown", function (event) {
      if ((typeof event.button === "number" && event.button !== 0) || event.isPrimary === false) {
        return;
      }

      activePointerId = event.pointerId;
      dragStartY = event.clientY;
      dragStartHeight = self.measuredHeight(self.translitPane, MIN_TRANSLIT_PANE_HEIGHT);
      dragMaximumHeight = self.paneSplitterMaximumHeight();
      self.paneSplitter.classList.add("is-dragging");
      self.document.body.classList.add("is-resizing-panes");
      if (typeof self.paneSplitter.setPointerCapture === "function") {
        self.paneSplitter.setPointerCapture(event.pointerId);
      }
      event.preventDefault();
    });

    self.listen(self.window, "pointermove", function (event) {
      if (activePointerId === null || event.pointerId !== activePointerId) {
        return;
      }

      self.setTranslitPaneHeight(
        dragStartHeight + event.clientY - dragStartY,
        dragMaximumHeight
      );
      event.preventDefault();
    });

    function finishPaneDrag(event) {
      if (activePointerId === null || event.pointerId !== activePointerId) {
        return;
      }

      if (typeof self.paneSplitter.releasePointerCapture === "function") {
        self.paneSplitter.releasePointerCapture(activePointerId);
      }
      activePointerId = null;
      self.paneSplitter.classList.remove("is-dragging");
      self.document.body.classList.remove("is-resizing-panes");
    }

    self.listen(self.window, "pointerup", finishPaneDrag);
    self.listen(self.window, "pointercancel", finishPaneDrag);

    self.paneSplitter.addEventListener("keydown", function (event) {
      const currentHeight = self.measuredHeight(self.translitPane, MIN_TRANSLIT_PANE_HEIGHT);
      const maximumHeight = self.paneSplitterMaximumHeight();
      let nextHeight = null;

      if (event.key === "ArrowUp") {
        nextHeight = currentHeight - SPLITTER_KEYBOARD_STEP;
      } else if (event.key === "ArrowDown") {
        nextHeight = currentHeight + SPLITTER_KEYBOARD_STEP;
      } else if (event.key === "Home") {
        nextHeight = MIN_TRANSLIT_PANE_HEIGHT;
      } else if (event.key === "End") {
        nextHeight = maximumHeight;
      }

      if (nextHeight === null) {
        return;
      }

      self.setTranslitPaneHeight(nextHeight, maximumHeight);
      event.preventDefault();
    });
  }

  syncServiceStripLayout() {
    const self = this;
    if (!self.serviceStrip || !self.tabCaptionsBox) {
      return;
    }

    const measuredWidth = Math.max(
      0,
      Math.floor(
        self.resultLayoutRoot && self.resultLayoutRoot.clientWidth
          ? self.resultLayoutRoot.clientWidth
          : self.lookupPanel && self.lookupPanel.clientWidth
            ? self.lookupPanel.clientWidth
            : 0
      )
    );

    if (!measuredWidth) {
      return;
    }

    const buttons = self.getServices().filter(service => service.button).map(service => ({
      node: service.button,
      text: service.button.textContent,
      className: service.button.className
    }));
    if (self.lastServiceStripLayout && self.lastServiceStripLayout.width === measuredWidth &&
        self.lastServiceStripLayout.buttons.length === buttons.length &&
        buttons.every((button, index) => {
          const previous = self.lastServiceStripLayout.buttons[index];
          return previous.node === button.node && previous.text === button.text &&
            previous.className === button.className;
        })) {
      return;
    }
    self.lastServiceStripLayout = { width: measuredWidth, buttons: buttons };

    const widthValue = String(measuredWidth) + "px";

    if (self.translitPane) {
      self.translitPane.style.width = widthValue;
      self.translitPane.style.maxWidth = widthValue;
    }
    if (self.resultFrame) {
      self.resultFrame.style.width = widthValue;
      self.resultFrame.style.maxWidth = widthValue;
    }
    if (self.dictVBox) {
      self.dictVBox.style.width = widthValue;
      self.dictVBox.style.maxWidth = widthValue;
    }
    if (self.dictHBox) {
      self.dictHBox.style.width = widthValue;
      self.dictHBox.style.maxWidth = widthValue;
    }

    self.tabCaptionsBox.style.width = widthValue;
    self.tabCaptionsBox.style.maxWidth = widthValue;
    self.serviceStrip.style.width = widthValue;
    self.serviceStrip.style.maxWidth = widthValue;

    self.layoutServiceStripRows(measuredWidth);
  }

  layoutServiceStripRows(maxRowWidth) {
    const self = this;
    if (self.disposed || !self.serviceStrip) {
      return;
    }

    const stripStyle = self.window.getComputedStyle ? self.window.getComputedStyle(self.serviceStrip) : null;
    const horizontalPadding = stripStyle
      ? (parseFloat(stripStyle.paddingLeft || "0") + parseFloat(stripStyle.paddingRight || "0"))
      : 0;
    const widthLimit = Math.max(
      0,
      Math.floor((self.serviceStrip.clientWidth || maxRowWidth || 0) - horizontalPadding - 1)
    );
    const buttons = self.getServices()
      .map(function (service) {
        return service.button;
      })
      .filter(Boolean);

    self.serviceStrip.innerHTML = "";

    if (!buttons.length) {
      return;
    }

    if (!widthLimit) {
      const fallbackRow = self.document.createElement("div");
      fallbackRow.className = "service-strip-row";
      for (const button of buttons) {
        fallbackRow.appendChild(button);
      }
      self.serviceStrip.appendChild(fallbackRow);
      return;
    }

    let currentRow = self.document.createElement("div");
    currentRow.className = "service-strip-row";
    self.serviceStrip.appendChild(currentRow);

    let currentWidth = 0;
    const gapWidth = 5;

    for (const button of buttons) {
      button.style.maxWidth = "";
      currentRow.appendChild(button);
      const buttonWidth = Math.ceil(button.getBoundingClientRect().width);
      const predictedWidth = currentWidth ? currentWidth + gapWidth + buttonWidth : buttonWidth;

      if (currentWidth && predictedWidth > widthLimit) {
        currentRow.removeChild(button);
        currentRow = self.document.createElement("div");
        currentRow.className = "service-strip-row";
        self.serviceStrip.appendChild(currentRow);
        currentRow.appendChild(button);
        currentWidth = Math.ceil(button.getBoundingClientRect().width);
      } else {
        currentWidth = predictedWidth;
      }
    }
  }

  scheduleServiceStripLayout() {
    const self = this;
    if (self.disposed || !self.serviceStrip) {
      return;
    }

    if (self.serviceStripLayoutFrame) {
      cancelAnimationFrame(self.serviceStripLayoutFrame);
    }
    if (self.serviceStripLayoutFollowupFrame) {
      cancelAnimationFrame(self.serviceStripLayoutFollowupFrame);
    }

    while (self.serviceStripLayoutTimers.length) {
      clearTimeout(self.serviceStripLayoutTimers.pop());
    }

    self.serviceStripLayoutFrame = requestAnimationFrame(function () {
      self.serviceStripLayoutFrame = 0;
      if (self.disposed) return;
      self.syncServiceStripLayout();
      self.serviceStripLayoutFollowupFrame = requestAnimationFrame(function () {
        self.serviceStripLayoutFollowupFrame = 0;
        if (!self.disposed) self.syncServiceStripLayout();
      });
    });

    for (const delay of [40, 120, 260, 520]) {
      self.serviceStripLayoutTimers.push(setTimeout(function () {
        if (!self.disposed) self.syncServiceStripLayout();
      }, delay));
    }
  }
  dispose() {
    super.dispose();
    cancelAnimationFrame(this.serviceStripLayoutFrame);
    cancelAnimationFrame(this.serviceStripLayoutFollowupFrame);
    this.serviceStripLayoutFrame = 0;
    this.serviceStripLayoutFollowupFrame = 0;
    for (const timer of this.serviceStripLayoutTimers) clearTimeout(timer);
    this.serviceStripLayoutTimers = [];
  }

}
