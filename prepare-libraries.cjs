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
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const root = __dirname;
const packages = [
  ["pinyin-pro", "dist/esm", "lex/zh/vendor/pinyin-pro", ["index.mjs", "common", "core", "data"]],
  ["vidyut-sandhi-js", "dist", "lex/devanagari/vendor/vidyut-sandhi", ["index.js", "rules.csv", "LICENSE", "NOTICE.md"]],
  ["sanskrit-parser-js", "dist", "lex/devanagari/vendor/sanskrit-parser", ["index.js", "LICENSE", "NOTICE.md"]],
  ["web-resource-manager", "src", "vendor/web-resource-manager", ["index.js", "manager.js", "manifest.js", "storage.js"]]
];
for (const [name, source, destination, files] of packages) {
  const pkg = path.join(root, "node_modules", name);
  if (source === "dist") {
    const script = JSON.parse(fs.readFileSync(path.join(pkg, "package.json"), "utf8")).scripts.build;
    const match = /^node (scripts\/[\w.-]+)$/.exec(script);
    if (!match) throw new Error("Unexpected build command for " + name);
    execFileSync(process.execPath, [match[1]], { cwd: pkg, stdio: "inherit" });
  }
  const target = path.join(root, "src", destination);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (fs.existsSync(target) && (fs.lstatSync(target).isSymbolicLink() || fs.existsSync(path.join(target, ".git")))) {
    throw new Error("Unsafe library target: " + target);
  }
  const stage = fs.mkdtempSync(path.join(path.dirname(target), ".tmp-library-"));
  const replacement = path.join(stage, "replacement");
  const previous = path.join(stage, "previous");
  fs.mkdirSync(replacement);
  try {
    for (const file of files) fs.cpSync(path.join(pkg, source, file), path.join(replacement, file), { recursive: true });
    if (source === "src" || source === "dist/esm") fs.copyFileSync(path.join(pkg, "LICENSE"), path.join(replacement, "LICENSE"));
    if (fs.existsSync(target)) fs.renameSync(target, previous);
    try { fs.renameSync(replacement, target); }
    catch (error) {
      if (fs.existsSync(previous)) fs.renameSync(previous, target);
      throw error;
    }
  } finally {
    if (!fs.existsSync(previous) || fs.existsSync(target)) fs.rmSync(stage, { recursive: true, force: true });
  }
  console.log("Prepared " + name + " -> " + destination);
}
