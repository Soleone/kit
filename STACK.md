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
| data, desktop and mobile | SQLite: `node:sqlite`, `sql.js` in the browser | tasks |
| data, web | none: browser storage or files | Postgres once production data needs a server (not chosen yet) |
| server | none by default; a Cloudflare Worker with a bare `fetch` handler when one is needed | tasks feedback worker |
| server framework | undecided | Hono is the first candidate (runs on Workers and Node); pick it when routes justify it |
| hosting | static, free tier | Vercel and Cloudflare are both in use; not settled |
| release | release-it with `@release-it/conventional-changelog`, asking only for the bump, before the checks | r6, r10 |
| desktop release | signed Windows installer and updater from GitHub Actions, files in kit's `tauri/` | r11, `kit release-setup` |
| node CLI | undecided | showcase is plain Node ESM JavaScript with `node --test`, tracked as `node-cli` though kit has no such template; workwork settles it |

How to build within this stack (UI rules, spec, principles) is in a kit project's AGENTS.md, which
starts from `templates/web/AGENTS.kit.md` in the kit repo.
