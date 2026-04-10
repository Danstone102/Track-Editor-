# Track Editor

Three.js **track layout editor**: place straight / curve pieces (GLB from Blender or placeholders), move with gizmos, **export JSON** for games.

**LAN on Pi:** `http://192.168.0.48:8088/` (port **8088** — Kart Racer uses **8087**.)

## Local dev

```bash
npm install
npm run dev
```

## Build & Pi deploy (from Windows)

```bash
npm run build
npm run deploy:pi
```

Or copy `track-editor.service` to the Pi (`/etc/systemd/system/`), `daemon-reload`, `enable --now track-editor`.

## GitHub

```bash
git init
git remote add origin https://github.com/Danstone102/Track-Editor-.git
git add -A
git commit -m "Initial Track Editor (Vite + Three.js)"
git branch -M main
git push -u origin main
```

## Layout JSON

Exported files list each piece with `id`, `type`, `position`, `rotation` (radians, YXZ), `scale`, and optional `asset` path. Games can load the same JSON and instantiate GLBs from `public/track-pieces/`.

## Blender assets

Export GLBs into `public/track-pieces/` using the names in `src/trackLayout.js` (`straight.glb`, `curve45.glb`, `curve90.glb`).
