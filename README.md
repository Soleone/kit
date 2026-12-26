# kit

Start projects from shared best practices and see what each project needs to catch up.

[Try it in your browser](https://kit.soleone.xyz)

![Kit lists a project one revision behind, checks its spec citations, then previews its upgrade](docs/media/kit-demo.webp)

## Try it

From this checkout, with Node.js 22 or later:

```sh
npx --yes @soleone/showcase-terminal@0.2.0 --serve --port 4316 --out demo/dist/browser
```

Open [the local demo](http://127.0.0.1:4316/) in a recent desktop browser. Kit opens on Field Notes,
where `kit status` finds an unapplied revision, `kit check` checks that a sample test scenario cites a
spec rule, and `kit upgrade` previews the steps without applying them.

No sign-in, keys, or access to your projects. The real Kit runs in a browser sandbox with synthetic
files and a stand-in for Git's file listing. The demo needs internet access to load the browser
runtime and theme; it does not run scaffolding, registry comparisons, or knip.

## Use Kit on your projects

With Node.js 22.5 or later, run `node /path/to/kit/bin/kit.mjs` or symlink `bin/kit.mjs` as `kit`
on your `PATH`. Set `$SRC` to the parent directory you want `kit status` to search. Kit defaults
it to `~/src`. Creating a web project also needs Vite+, pnpm and Git.

```sh
kit new my-app        # scaffold ./my-app (template: web)
kit init              # scaffold the current empty directory, named after it
kit check             # spec citations, vendored registry and release file drift, and unused code
kit status            # every project under $SRC with a .kit.json, how far behind it is, and which have no spec
kit upgrade           # print the CHANGELOG steps this project hasn't applied; --mark when kit check passes
kit adopt             # start tracking an existing project at r0
kit release-setup     # give a Tauri app the release files, an update signing key and its GitHub secrets
kit check-windows     # type-check a Tauri app's Rust code for Windows from Linux
kit stack             # the current pick per stack dimension (STACK.md), for an agent starting work
```

## How it works

kit doesn't freeze package versions. `kit new` runs the upstream generators at their latest
(`vp create` for Vite+ React, `shadcn init` for base-nova, `shadcn add @soleone/theme-picker`) and
then lays the template's files on top. The template holds only what is ours: the `vite.config.ts`
lint and format rules, the theme wiring, `AGENTS.md`, and the `spec/` skeleton.

A **revision** is an entry in [CHANGELOG.md](CHANGELOG.md), written as steps an agent can apply to an
existing project. Each project's `.kit.json` records its template and revision, so `kit status` finds
projects by scanning `$SRC` and there is no list to keep in sync. Upgrades are applied by an agent from
the changelog rather than by syncing files, because projects diverge after day one.

The exception is `tauri/`: the release files of the Tauri apps are the same in every app, so `kit check`
compares them. Change them here, then copy them to the apps.

A project that isn't JS (an Unreal game, say) has no `package.json`: kit finds it by its `.kit.json`
instead. Its tests aren't `*.test.ts` files either, so it lists their globs under `"tests"` in
`.kit.json`, for example `["tests/scenarios/**/*.json", "Source/**/Tests/**/*.cpp"]`. There, any
string starting with `"slug: "` cites a rule, since there's no `test(` call to anchor on.

## Templates

| template | what |
|---|---|
| `web` | Vite+ (vite, oxlint, oxfmt, type-aware checks), React, Tailwind 4, shadcn base-nova on Base UI, @soleone theme kit and picker |

Later: `node-cli` (a `vp create vite:library` base with tsdown) and `pi-extension`.

## Development

Run `node --test` to exercise the demo fixture against the real CLI. To re-record the browser demo,
install [agent-browser](https://github.com/vercel-labs/agent-browser) with its browser, FFmpeg with
libwebp, and [showcase](https://github.com/Soleone/showcase), then run:

```sh
npm --prefix demo ci
showcase capture .
```

For changes to Kit itself:

1. Change `templates/` or `bin/kit.mjs`, and run `kit new` in a scratch directory to check the result
   passes `vp check` and `kit check`.
2. Add a new `## rN (date)` entry at the top of CHANGELOG.md that says what changed and how an
   existing project adopts it.
3. If a stack pick changed, update [STACK.md](STACK.md) too: CHANGELOG holds the steps, STACK.md the
   current state.

Shared components don't belong here; they go in the registry (Soleone/shadcn-components).
