# Florr Petal Gacha (Pass 1.1)

Open `index.html` in a modern browser. The prototype uses localStorage and does not require a server.

## Project structure
- `data/petals.json` — human-readable petal catalog (source of truth)
- `data/petals.js` — browser-loaded copy of the catalog; keep synchronized with the JSON
- `js/config.js` — rarity/finish odds and opening settings
- `js/gacha.js` — pull selection, validation, and collection calculations
- `js/storage.js` — localStorage persistence
- `js/ui.js` — interface rendering
- `icons/` — petal artwork
- `tests/run.js` — automated tests

## Catalog verification policy
Entries marked `needsVerification: true` remain in the data file for review, but are hidden from the gacha, inventory display, collection book, and completion denominator. The pull validator rejects them even if a caller attempts to request one directly. Remove the flag only after confirming the petal identity and starting rarity.

The supplied catalog currently contains 119 entries, including 26 pending entries. This is not a claim that all 119 are confirmed distinct in-game petals; the catalog still requires a manual reconciliation against the supplied screenshots and current wiki.

## Tests
Run `node tests/run.js` from this directory.

## Catalog build script
`tools/build.py` is intentionally disabled. The legacy script contained a hardcoded transcription and could overwrite curated catalog data and icons. Do not re-enable it without replacing it with a non-destructive asset workflow.
