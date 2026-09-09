/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/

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
