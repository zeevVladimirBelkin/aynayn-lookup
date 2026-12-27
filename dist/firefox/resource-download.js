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
import { resourceCommand } from "./resources.js";

// Resource-specific consumers supply an ID, a view callback and a callback
// for installed-version changes. Poll sync() while the consumer is active.
export class ResourceRequirement {
  constructor({ id, command = resourceCommand, isCurrent = () => true,
    onPrompt = () => {}, onChange = () => {}, autoAfterRemoval = true }) {
    Object.assign(this, {id, command, isCurrent, onPrompt, onChange, autoAfterRemoval});
    this.key = undefined;
    this.allowed = undefined;
    this.disposed = false;
    this.download = this.download.bind(this);
  }

  current() { return !this.disposed && this.isCurrent(); }

  dispose() { this.disposed = true; }

  render(state = this.state) {
    if (!this.current() || !state) return;
    const busy = state.busy || Boolean(this.manualJob || this.automaticJob);
    const show = !this.key && (!state.allowed || state.held || busy || this.error || this.removed);
    this.onPrompt(show ? {
      busy, loaded: state.loaded, total: state.total, error: this.error
    } : null, this.download);
  }

  async sync() {
    if (!this.current() || this.syncJob) return this.syncJob;
    this.syncJob = (async () => {
      const state = await this.command("downloadStatus", this.id);
      if (!this.current()) return;
      const previous = this.key;
      const changed = previous !== state.installedKey;
      const becameAllowed = this.allowed !== true && state.allowed;
      this.key = state.installedKey;
      this.allowed = state.allowed;
      this.state = state;
      if (this.key) {
        this.error = null;
        this.removed = false;
      } else if (previous && !this.autoAfterRemoval) {
        // Do not immediately undo an explicit removal in the active consumer.
        this.removed = true;
      }
      if (changed) this.onChange(this.key, previous);
      if (state.allowed && !state.busy && !this.removed &&
          (changed || becameAllowed) && !this.manualJob && !this.automaticJob)
        this.startAutomatic();
      this.render();
    })().catch(() => {
      // An extension reload can temporarily interrupt messaging.
    }).finally(() => { this.syncJob = null; });
    return this.syncJob;
  }

  startAutomatic() {
    if (!this.current() || this.automaticJob) return;
    this.automaticJob = Promise.resolve().then(() => this.current() && this.command("loadOnDemand", this.id))
      .catch(error => { if (!this.key) this.error = error.message || "Download failed"; })
      .finally(() => {
        this.automaticJob = null;
        if (this.current()) void this.sync();
      });
  }

  async download() {
    if (!this.current() || this.key || this.manualJob) return;
    this.error = null;
    this.manualJob = Promise.resolve().then(() => this.command("download", this.id));
    this.render();
    try { await this.manualJob; }
    catch (error) { this.error = error.message || "Download failed"; }
    finally {
      this.manualJob = null;
      if (this.current()) {
        await this.sync();
        this.render();
      }
    }
  }
}

// Owns only the prompt in a dedicated consumer-supplied container.
// A caller replacing that container's content must reset() first.
export class ResourceDownloadPrompt {
  constructor({ document = globalThis.document, container, itemTag = "div",
    resourceName = "Required resource", resourceType = "resource", downloadLabel = "Download required " + resourceType, onVisibility = () => {} }) {
    Object.assign(this, {document, container, itemTag, resourceName, resourceType, downloadLabel, onVisibility});
    this.reset();
  }

  reset() { this.signature = null; }

  render(state, onDownload) {
    if (!this.container) return;
    if (!state) {
      if (this.signature !== null) {
        this.reset();
        this.container.replaceChildren();
        this.onVisibility(false);
      }
      return;
    }
    const signature = JSON.stringify(state);
    if (signature === this.signature) return;
    this.signature = signature;
    const item = this.document.createElement(this.itemTag);
    if (state.busy) {
      item.append("Downloading required " + this.resourceType + "... ");
      const bar = this.document.createElement("progress");
      if (state.total > 0) {
        bar.max = state.total;
        bar.value = state.loaded;
      }
      bar.setAttribute("aria-label", this.resourceName + " download progress");
      item.append(bar);
    } else {
      if (state.error) item.append("Download failed. ");
      const link = this.document.createElement("a");
      link.href = "#";
      link.textContent = state.error ? "Retry " + this.resourceType + " download" : this.downloadLabel;
      link.title = state.error || "Download " + this.resourceName + " manually";
      link.addEventListener("click", event => {
        event.preventDefault();
        onDownload?.();
      });
      item.append(link);
    }
    this.container.replaceChildren(item);
    this.onVisibility(true);
  }
}
