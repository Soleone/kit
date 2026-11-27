# kit

Starts new projects from Soleone's current best practices and keeps track of which revision of those
practices each project is on. `bin/kit.mjs` is linked as `kit` from `~/.local/bin`.

```sh
kit new my-app        # scaffold ./my-app (template: web)
kit init              # scaffold the current empty directory, named after it
kit check             # spec rules cited by tests? vendored shadcn/@soleone files match upstream? no dead code?
kit status            # every project under $SRC with a .kit.json, how far behind it is, and which have no spec
kit upgrade           # print the CHANGELOG steps this project hasn't applied; --mark when kit check passes
kit adopt             # start tracking an existing project at r0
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

A project that isn't JS (an Unreal game, say) has no `package.json`: kit finds it by its `.kit.json`
instead. Its tests aren't `*.test.ts` files either, so it lists their globs under `"tests"` in
`.kit.json`, for example `["tests/scenarios/**/*.json", "Source/**/Tests/**/*.cpp"]`. There, any
string starting with `"slug: "` cites a rule, since there's no `test(` call to anchor on.

## Templates

| template | what |
|---|---|
| `web` | Vite+ (vite, oxlint, oxfmt, type-aware checks), React, Tailwind 4, shadcn base-nova on Base UI, @soleone theme kit and picker |

Later: `node-cli` (a `vp create vite:library` base with tsdown) and `pi-extension`.

## Changing the kit

1. Change `templates/` or `bin/kit.mjs`, and run `kit new` in a scratch directory to check the result
   passes `vp check` and `kit check`.
2. Add a new `## rN (date)` entry at the top of CHANGELOG.md that says what changed and how an
   existing project adopts it.
3. If a stack pick changed, update [STACK.md](STACK.md) too: CHANGELOG holds the steps, STACK.md the
   current state.

Shared components don't belong here; they go in the registry (Soleone/shadcn-components).
