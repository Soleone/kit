# TODO

## r2: Turn recurring prune decisions into prevention

- [ ] Review real prune decisions at the next kit maintenance session.
  - Read `decision.json` files under `$DATA/apps/pi-prune/reviews/` (default `~/data/apps/pi-prune/reviews/`). Use real accepted/rejected findings, not synthetic eval results.
  - During normal user-requested prune reviews, record decisions using the existing prune procedure. Do not launch reviews automatically to collect evidence.
- [ ] Find a reusable lesson from the same removal accepted in at least two distinct real increments.
  - Repetition is a reason to consider a rule, not proof that it belongs everywhere.
  - If evidence is insufficient, leave this pending. Do not invent changes just to release r2.
- [ ] Add the narrowest justified prevention: a lint rule or an instruction in `templates/web/AGENTS.kit.md`.
- [ ] Verify a scratch project passes `vp check` and `kit check`.
- [ ] Publish r2 with migration steps for existing projects in `CHANGELOG.md`.

One worthwhile prevention rule is enough for r2; it does not need to be a large release.

## When shadcn fixes the "use client" bug

With `"rsc": false`, shadcn strips `"use client"` from only every other installed file
([shadcn-ui/ui#12381](https://github.com/shadcn-ui/ui/issues/12381), fix PRs #12383 and #11918).
Nothing breaks meanwhile: `kit check` ignores that line. The GitHub account is subscribed to the issue; its
closing is the signal.

- [ ] Confirm the fix is in a released `shadcn` version.
- [ ] Publish a revision whose step reinstalls each vendored item, one item per `shadcn add --overwrite` so leading comments can be checked ([#9206](https://github.com/shadcn-ui/ui/issues/9206)), which removes the leftover `"use client"` lines.
- [ ] Remove the workaround in `bin/kit.mjs`: the one-dry-run-per-item batching in `checkVendored` and the `"use client"` filter in `differsFromUpstream`, then verify `kit check` still passes in every project.
