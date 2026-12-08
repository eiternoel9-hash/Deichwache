# Deichwache

Lernspiel Ingenieurhydrologie als Web-App (PWA). Läuft offline, installierbar über Safari: Teilen → „Zum Home-Bildschirm“.

- `index.html`: Spiel, Karteikarten, Kataloge
- `g3d.js`: 3D-Spiele (gebaut aus `src/g3d.js` mit three.js r187 und esbuild)
- `k17.js`: Fragenkatalog 2017
- `sw.js`: Offline-Speicher (bei Änderungen `CACHE` hochzählen)

Neu bauen: `esbuild src/g3d.js --bundle --format=esm --minify --outfile=g3d.js` (three im node_modules).
