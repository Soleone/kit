# Stack

The current pick for each dimension, as of the latest revision. `kit stack` prints this file.
CHANGELOG.md says how picks changed; this file says where they stand. A dimension without a real
project behind its pick says so instead of guessing.

| dimension | pick | notes |
|---|---|---|
| language | TypeScript | Rust only inside the Tauri shell |
| package manager | pnpm | |
| toolchain | Vite+ (`vp`): vite, oxlint, oxfmt, type-aware checks, `vp test` | config lives in `vite.config.ts` |
| frontend | React | no client router yet; no project has needed one |
| components | shadcn base-nova on Base UI, `@soleone` registry | vendored, checked by `kit check` |
| styling | Tailwind 4, tokens from `@soleone/theme` | |
| dead code | knip, run by `kit check` | |
| app shell | web app first; Tauri 2 when it must be desktop or mobile | tasks |
| data, desktop and mobile | SQLite (`node:sqlite`, bundled `rusqlite` in Tauri, `sql.js` in the browser) or plain files | tasks, supplydrop, yap |
| data, web | browser storage (IndexedDB, localStorage) or build-time static JSON + loopback dev editor | gaming, vibestep, portfolio |
| sync | Syncthing over plain files (desktop/mobile) or one Cloudflare Durable Object + R2 (small-group web) | tasks, citizenship |
| server | none by default; a Cloudflare Worker with a bare `fetch` handler (and a Durable Object for serialized state) | tasks, citizenship |
| server framework | undecided | Hono is the first candidate (runs on Workers and Node); pick it when routes justify it |
| hosting | static, free tier | Vercel and Cloudflare are both in use; not settled |
| release | release-it with `@release-it/conventional-changelog`, asking only for the bump, before the checks | r6, r10 |
| desktop release | signed Windows installer and updater from GitHub Actions, files in kit's `tauri/` | r11, `kit release-setup` |
| node CLI | undecided | showcase is plain Node ESM JavaScript with `node --test`, tracked as `node-cli` though kit has no such template; workwork settles it |

How to build within this stack (UI rules, spec, principles, data and safety) is in a kit project's
AGENTS.md, which starts from `templates/web/AGENTS.kit.md` in the kit repo.

## Lightweight patterns (candidates)

Not yet proven in a kit project; evaluate these before adding a hosted server or database.

| need | pattern | trade-off / note |
|---|---|---|
| local folders in a static web app | File System Access API | reads/writes a user-chosen folder (including Syncthing/iCloud) with no companion server; Chromium-only |
| fast local SQL in the browser | OPFS + SQLite WASM | faster and more structured than IndexedDB, runs in a Web Worker |
| ephemeral multiplayer / room pairing | Trystero (WebRTC via BitTorrent/Nostr/MQTT) + CRDT (`Yjs` / `Loro`) | zero server; always set `password` (AES-GCM); best-effort transport (strict NATs can fail without TURN), not durable storage |
| private sync without user accounts | zero-knowledge `#hash` sync | derive encryption key from URL fragment (never sent to server); store only ciphertext + append-only ops/CRDT deltas in a DO or R2 |
| reliable scale-to-zero live rooms | Cloudflare Durable Objects + WebSocket Hibernation | near-$0 idle cost with per-room SQLite when P2P NAT traversal isn't enough |
| large read-only datasets | static `.sqlite` (`sql.js-httpvfs`) or `.parquet` (DuckDB-WASM) over HTTP `Range` | host on R2 or static hosting; browser fetches only needed pages with no API server |
| ownership without an auth stack | client-signed WebCrypto Ed25519 keypair or Passkey | thin Worker verifies signatures; no `users` table, emails, or password resets |
