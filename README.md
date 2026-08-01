# Ayn Ayn Web Extension

Ayn Ayn is a browser extension for researching Semitic text. It can capture the current selection, transliterate it, show word-level variants, and launch useful follow-up links for Arabic, Syriac, Hebrew, and Ge'ez.

## Repository Layout

- `src/` contains the source files and browser-specific manifest templates.
- `dist/chrome/` contains the Chrome-ready build output.
- `dist/firefox/` contains the Firefox-ready build output.
- `build.ps1` rebuilds the browser-specific `dist/` folders from `src/` and creates release packages.

## Build

Run the PowerShell build script from the repository root:

```powershell
.\build.ps1
```

This creates:

- `dist/aynayn.xpi` for Firefox.
- `dist/aynayn.crx` for Chrome.
- `dist/aynayn.pem` on the first Chrome build. Keep this private key safe: reuse it for every later CRX release so Chrome retains the extension identity.

To use a signing key stored elsewhere, pass its path explicitly:

```powershell
.\build.ps1 -ChromeKeyPath 'D:\release-keys\aynayn.pem'
```

## Load the Extension

Chrome:

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Choose **Load unpacked** and select `dist/chrome`.

Firefox:

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose **Load Temporary Add-on**.
3. Select `dist/firefox/manifest.json`.
