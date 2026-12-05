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

function verificationOrigins(service) {
  const urls = [service && service.url].concat(
    service && service.verification && service.verification.origins || []
  );
  return Array.from(new Set(urls.flatMap(function (url) {
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" ? [parsed.origin] : [];
    } catch (error) {
      return [];
    }
  })));
}

function isAccessStatus(status) {
  return status === "verification_required" || status === "rate_limited";
}

// A paused job retains its provider lock but releases its concurrency slot.
// Other providers can finish while a human completes verification.
function createProviderRequestQueue(concurrency) {
  const pending = [];
  const busy = new Set();
  const paused = new Set();
  const skipped = new Set();
  let closed = false;

  function pump() {
    if (closed) return;
    while (Array.from(busy).filter(key => !paused.has(key)).length < concurrency) {
      const index = pending.findIndex(job => !busy.has(job.key));
      if (index < 0) return;
      const job = pending.splice(index, 1)[0];
      busy.add(job.key);
      (async function () {
        try {
          job.resolve(await job.task());
        } catch (error) {
          job.reject(error);
        } finally {
          busy.delete(job.key);
          paused.delete(job.key);
          pump();
        }
      })();
    }
  }

  return {
    run: function (group, task) {
      if (closed || skipped.has(group)) return Promise.resolve();
      return new Promise(function (resolve, reject) {
        pending.push({ key: group || Symbol(), task, resolve, reject });
        pump();
      });
    },
    pause: function (group) {
      if (group) paused.add(group);
      pump();
    },
    resume: function (group) {
      paused.delete(group);
      pump();
    },
    skip: function (group) {
      skipped.add(group);
      for (let index = pending.length - 1; index >= 0; index -= 1) {
        if (pending[index].key === group) pending.splice(index, 1)[0].resolve();
      }
    },
    close: function () {
      closed = true;
      for (const job of pending.splice(0)) job.resolve();
      paused.clear();
    }
  };
}

export { verificationOrigins, isAccessStatus, createProviderRequestQueue };
