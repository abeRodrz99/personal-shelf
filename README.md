# Shelf

A personal reading journal for physical books and audiobooks. This is the source of the latest existing Shelf site, with its current design, reading dashboard, editable heatmap history, library filters and collections, notes, dictionary lookup, pronunciation, and custom appearance settings.

## Run locally

No npm install or build is required for this version. Serve the repository root with a static server:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000.

## Deploy to Vercel

1. Import this repository in Vercel.
2. Choose **Other** as the framework preset, with the repository root as the root directory.
3. No install or build command is required. Serve the repository root as the output directory.
4. Deploy, then add `shelf.abelrodrz.com` in the project's Settings > Domains and configure the exact DNS record Vercel specifies.

## Current storage and integrations

This version stores the library, reading history, lists, notes, vocabulary, and settings in browser local storage. It includes sample data for a fresh installation. Exports are available under Settings.

Google Books search currently uses the public API directly. Dictionary definitions use the Free Dictionary API, and pronunciation uses the browser speech synthesis API. No API keys are included.

The planned production upgrade is Neon PostgreSQL, Neon Auth, authenticated access with row-level security, a server-side Google Books API key, and an import flow for existing library exports. These are not yet configured. Do not rely on the current static app for cross-device sync or authentication.

Before switching domains, export your existing library from Settings. Browser data is scoped to the original domain and does not automatically transfer. Keep exported personal reading data and all credentials out of this public repository.
