# Kit revisions

Newest first. Each entry is written as steps an agent can apply to a project on the previous revision.
`kit upgrade` prints the entries a project hasn't applied yet; `kit upgrade --mark` records the latest.
Projects adopted with `kit adopt` start at r0 (before kit), so r1 reads as the full checklist.

## r13 (2026-12-29)

Lightweight data and safety defaults are part of the kit. Good patterns were already in use across projects (loopback-only servers, `Host`/`Origin` checks, `WAL` + `busy_timeout`, `baseRev` 409 checks, constant-time token comparison), but inconsistently applied: one app had `WAL` while another didn't, one used constant-time auth while another used `===`, and browser-only stores didn't ask for persistent storage. `STACK.md` now also lists proven low-server picks alongside candidate patterns (`File System Access API`, `OPFS`, `Trystero`, zero-knowledge `#hash` sync, hibernating Durable Objects, static Range SQLite) so agents reach for cheap, safe designs before proposing a server or hosted database.

To apply to an existing project:

1. Copy the `## Data and safety` section from `templates/web/AGENTS.kit.md` into the project's `AGENTS.md`.
2. Audit whichever bullets apply to this project:
   - Localhost server: verify `127.0.0.1` bind, `Host`/`Origin` checks, and constant-time token compare.
   - Edge/sync worker: verify constant-time secret compare, scoped `Access-Control-Allow-Origin`, body size cap, and conflict handling.
   - SQLite: verify `WAL`, `busy_timeout`, `PRAGMA user_version` migrations, and orphan blob cleanup.
   - Browser-only storage: call `navigator.storage.persist()` on first write and check that unsynced data can be exported.
3. Run `kit check`, then `kit upgrade --mark`.

## r12 (2026-12-28)

Theme palettes actually apply. `shadcn init` writes stock neutral `:root` and `.dark` blocks into `src/index.css`, and `@soleone/theme` maps `--om-*` onto those same tokens inside `:where(:root, [data-theme])` and `:where(.dark)` at zero specificity, so the stock blocks silently won over every palette (including Gilt's `#D4AF37` accent). `kit new` / `kit init` now strips those stock blocks during scaffolding, and `kit check` fails if any non-vendored CSS overrides `theme.css` tokens in `:root` or `.dark`.

To apply to an existing project:

1. In `src/index.css` (or your global stylesheet), remove the stock shadcn `:root` and `.dark` blocks that define `--background`, `--primary`, `--card`, etc. Keep `@theme inline`, `@layer base`, and any app-specific custom tokens in `:root`.
2. Run `kit check`, then `kit upgrade --mark`.

## r11 (2026-12-26)

Tauri apps release from the same files. The release setup was copied from Pluck by hand for each new app, with the name changed in every file, so a fix in one app never reached the others. The files in kit's `tauri/` folder now read the app's name from `tauri.conf.json` and the pnpm version from `package.json`, so they are the same in every app and `kit check` compares them. Applies to Tauri apps with a Windows installer that updates itself; `kit check` recognizes them by `src-tauri/tauri.release.conf.json`. The shared workflow also runs the tests, which Yap's and Perch's didn't.

To apply to an existing project:

1. In `.gitattributes`, add `* text=auto eol=lf`, and in `vite.config.ts` add `"CHANGELOG.md"` to `fmt.ignorePatterns`. Without them `vp check` fails on the Windows runner. New projects have both.
2. App already releases: copy the files from kit's `tauri/` folder over its own. If it needs its own version of one (Tasks builds for more platforms), list that path under `allowDrift` in `.kit.json`.
3. App doesn't release yet:
   1. Run `kit release-setup`. It copies the files, creates the update signing key in `$DATA/secrets/<repo>`, writes the updater config and sets the two Actions secrets. The GitHub repo must exist, and be public for the updater to reach its releases. Ask the person to back up the secrets folder.
   2. Add `release-it`, `@release-it/conventional-changelog` and the scripts `"release": "release-it"` and `"build:tauri": "tauri build"`. Set `"version": "../package.json"` in `tauri.conf.json` and pin pnpm in `devEngines.packageManager`.
   3. Add `tauri-plugin-updater` and a banner that offers the update. Copy Yap's: `src/UpdateBanner.tsx`, `availableUpdate` in `src/bridge.ts`, the plugins in `src-tauri/src` and their permissions in `src-tauri/capabilities`.
4. In AGENTS.md, say under "Releasing" that kit owns these files, and replace instructions for making mingw stubs with `kit check-windows`.

Vercel demos, Android builds and sidecars stay in the app.

## r10 (2026-12-26)

Releases ask one question, the version, and it comes first. Tests used to run before that question or before the commit, tag and push confirmations, so a release sat waiting for Enter after everyone had looked away. With `only-version`, picking the version is the go-ahead for the rest. Applies to any project that releases with release-it, whatever its template.

To apply to an existing project:

1. In `.release-it.json` (or the `release-it` key of `package.json`), add `"only-version": true` at the top level. It works the same when a script calls `release()`.
2. Move checks from the `before:init` hook to `before:bump`. They then run after the version question and still before anything changes, so a failing test leaves the project untouched.
3. Check that r6's `ignoreRecommendedBump` is set. Without it there is no question left at all.
4. A project that publishes to npm needs release-it 20.2.1 or later: older versions hide npm's own two-factor prompt in this mode. release-it still asks before `npm publish`; there is no setting for that.

## r9 (2026-11-25)

The spec is checked, not just asked for. r1 step 9 asked for `spec/`, and projects were still marked as up to date without one; factory reached r8 with no rules at all. `kit check` now fails without `spec/README.md`, without rules, on a duplicate rule, on a test or spec citing a rule that doesn't exist, and when a project has tests but none cite a rule. `kit upgrade --mark` runs `kit check` first and refuses to mark a project that fails it. `kit status` flags projects with no spec.

Rules live in area files (`spec/<area>.md`); `spec/README.md` explains the format, lists the areas and holds the glossary, and its example table isn't read as rules.

To apply to an existing project:

1. Without a `spec/`: copy `templates/web/spec/README.md`, then write the app's behavior as rule tables, one file per area. Recover intent from the README, the tests, plans and the agent sessions that built it, not only from the code. Start each existing test's title with the slug of the rule it proves.
2. With rules in `spec/README.md` itself: move them into area files and link those from the README.
3. Remove a project-local spec checker (Tasks has `scripts/check-spec-rules.mjs` in its `lint` script); `kit check` does the same job. Keep its `--uncited` listing in mind: `kit check` doesn't print uncited rules.
4. Add the `kit check` sentence from the Spec section of `templates/web/AGENTS.kit.md` to the project's AGENTS.md.
5. Run `kit check`, then `kit upgrade --mark`.

## r8 (2026-11-23)

The page keeps its left and right edges still. When one view scrolls and the next doesn't, the scrollbar appearing or disappearing shifts the whole layout sideways, header included. The page now always reserves the scrollbar's room.

To apply to an existing project:

1. Add this inside the `@layer base` block of the global stylesheet (next to the pointer cursor rule from r2):

   ```css
   html {
     scrollbar-gutter: stable;
   }
   ```

2. Add the scrollbar bullet from `templates/web/AGENTS.kit.md` to the project's agent rules.

## r7 (2026-11-23)

Dialogs keep their top, left and right edges still. A centered dialog recenters whenever its height changes, so switching tabs or revealing a field makes the whole dialog jump, and a scrollbar appearing squeezes the content sideways. Dialogs are now pinned near the top, grow downward and always keep the scrollbar's room. Lint rejects the centered `DialogContent` so new dialogs can't miss it.

To apply to an existing project that uses the shadcn dialog:

1. Create `src/components/variants/dialog.tsx`:

   ```tsx
   import type { ComponentProps } from "react";
   import { cn } from "cn";
   import { DialogContent } from "@/components/ui/dialog";

   /** Dialog content pinned near the top instead of centered, so its top edge stays put while the content changes height. */
   export function AnchoredDialogContent({ className, ...props }: ComponentProps<typeof DialogContent>) {
     return (
       <DialogContent
         className={cn("top-16 max-h-[calc(100dvh-8rem)] translate-y-0 overflow-y-auto [scrollbar-gutter:stable]", className)}
         {...props}
       />
     );
   }
   ```

   A dialog with tabs is better off scrolling only the active panel, so the title and tabs stay in view: make the content `flex flex-col overflow-hidden [scrollbar-gutter:auto]`, the `Tabs` `min-h-0`, and each panel `-m-1 min-h-0 overflow-y-auto p-1 [scrollbar-gutter:stable]` (the 1px of margin and padding keeps focus rings from being clipped). factory's `src/components/variants/dialog.tsx` has these as `TabbedDialogContent` and `ScrollingTabsContent`.

2. Replace every `DialogContent` in app code with `AnchoredDialogContent`, and drop any `max-h-*`/`overflow-y-auto` the call sites set themselves.
3. In `vite.config.ts`, add `noCenteredDialog` next to `noBaseUi` (copy it from `templates/web/vite.config.ts`) and pass it as `paths: [noCenteredDialog]` to the top-level `no-restricted-imports` rule. The `src/components/variants/**` override keeps only `patterns: [noBaseUi]`, so the wrapper may import it.
4. Add the dialog bullet from `templates/web/AGENTS.kit.md` to the project's agent rules.

## r6 (2026-11-05)

Releases ask which part of the version to bump. Without `ignoreRecommendedBump`, `@release-it/conventional-changelog` picks the bump from the commits since the last tag (any `feat:` means minor) and releases without asking. With it, release-it asks for patch, minor or major, and the changelog is still written from the commits. Applies to any project that releases with release-it, whatever its template.

To apply to an existing project:

1. In `.release-it.json` (or the `release-it` key of `package.json`), add `"ignoreRecommendedBump": true` to the `@release-it/conventional-changelog` plugin options.
2. Keep the rest of the shape the projects share: `git.requireBranch: "main"`, `git.tagName: "v${version}"`, and the plugin with `preset: { "name": "conventionalcommits" }` and `infile: "CHANGELOG.md"`.

## r5 (2026-11-05)

Live pages (the hosted demos showcase grades S) get their look from [showcase-live-kit](https://github.com/Soleone/showcase-live-kit), a second registry, `@live`. `kit check` now checks every registry in `components.json`, so `src/components/live/` is vendored like `src/components/soleone/`.

To apply to an existing project:

1. Add `src/components/live/**` next to `src/components/soleone/**` in the `vendored` list of `vite.config.ts`, the `ignore` list of `knip.json` and `.gitattributes`.
2. Only for a project with a live page: add `"@live": "https://raw.githubusercontent.com/Soleone/showcase-live-kit/main/public/r/{name}.json"` to `registries` in `components.json` and follow the kit's README.

## r4 (2026-10-19)

Variant wrappers no longer default to `cva`. A plain class map plus `cn()` covers a wrapper with one state or one small set of kinds; `cva` is for several variant axes, compound variants, or classes exported for use without the component. The lint rules are unchanged: `cva` stays allowed only in `components/variants/`.

To apply to an existing project:

1. In `AGENTS.md`, replace the "Need a look the stock variants don't have?" bullet with the one in `templates/web/AGENTS.kit.md`.
2. Existing wrappers that use `cva` for a single state may switch to a class map, but don't need to.

## r3 (2026-10-16)

Dropped the D dark/light hotkey from `@soleone/theme`. `ThemeProvider` no longer takes `hotkeyFallbacks`.

To apply to an existing project:

1. Update the theme kit: `pnpm dlx shadcn@latest add @soleone/theme --overwrite`.
2. Remove `hotkeyFallbacks={...}` from `<ThemeProvider>` and delete `HOTKEY_FALLBACKS` from the theme config.

## r2 (2026-10-16)

Enabled the pointer cursor for enabled native buttons and `[role="button"]` controls.

To apply to an existing project, add this to its global stylesheet:

```css
@layer base {
  button:not(:disabled),
  [role="button"]:not(:disabled) {
    cursor: pointer;
  }
}
```

## r1 (2026-10-14)

The first revision: Vite+ React app with shadcn base-nova and the @soleone theme kit.

1. **Toolchain: Vite+.** `vp` for dev, build, lint (oxlint), format (oxfmt) and type checks. Run `vp migrate` to switch from Vite/ESLint/Prettier. Lint and format config lives in `vite.config.ts`, not `.oxlintrc.json` or `.prettierrc`. Copy the `lint` and `fmt` blocks from `templates/web/vite.config.ts`.
2. **Latest versions.** Dependencies use current releases, not pinned old ones and not `"latest"` as a range. Update with `vp update --latest` or `pnpm up --latest`.
3. **shadcn base-nova on neutral**, Base UI primitives. `components.json` lists the `@soleone` registry.
4. **Vendored code stays upstream.** `components/ui` and `components/soleone` are excluded from lint and format and must match upstream byte for byte. `kit check` verifies it; deliberate local edits are listed under `allowDrift` in `.kit.json` until they're moved out. `.gitattributes` marks both folders `linguist-vendored`, which keeps them out of module reviews such as `/prune src`.
5. **Custom variants are wrappers** in `components/variants/`, which may restyle primitives and import `cva`; everywhere else both are lint errors (see the `overrides` and `no-restricted-imports` in `templates/web/vite.config.ts`). To migrate, move each local edit out of `components/ui` into a wrapper there, point call sites at it, then restore the stock file with `shadcn add <item> --overwrite`.
6. **Theming via `@soleone/theme`.** Install with `pnpm dlx shadcn@latest add @soleone/theme-picker`, import `theme.css` and `material.css` after the shadcn imports, and keep the app's choices in a small config file (`src/theme/config.ts`). Vite apps inline the theme head with `@soleone/theme-vite` (`themePlugin` in `vite.config.ts`, `virtual:theme-options` in `main.tsx`); Next apps do it in the root layout (see portfolio).
7. **AGENTS.md** is the one agent file: what the app is, links to `spec/` and `docs/`, principles, UI rules, and "run `vp check` and `kit check`". The Vite+ block that `vp` maintains stays at the bottom.
8. **Dead code fails the check.** knip runs in `kit check` and reports unused files, exports and dependencies. Add it with `vp add -D knip` and copy `templates/web/knip.json` (it ignores the vendored folders).
9. **spec/** describes behavior as rule tables with `area.behavior` slugs that tests cite. Start with `spec/README.md` from the template.
