import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const kit = (path) => fileURLToPath(new URL(path, import.meta.url));

function themedApp(t, indexCss) {
  const app = mkdtempSync(join(tmpdir(), "kit-theme-"));
  t.after(() => rmSync(app, { recursive: true, force: true }));
  cpSync(kit("demo/browser/field-notes"), app, { recursive: true });
  mkdirSync(join(app, "src/components/soleone/theme"), { recursive: true });
  writeFileSync(
    join(app, "src/components/soleone/theme/theme.css"),
    ":where(:root, [data-theme]) { --background: var(--om-dark-background); --primary: var(--om-accent); }\n:where(.dark) { --border: color-mix(in oklab, var(--om-muted) 55%, transparent); }\n",
  );
  writeFileSync(join(app, "src/index.css"), indexCss);
  spawnSync("git", ["init", "--quiet"], { cwd: app });
  return app;
}

const check = (app) => spawnSync(process.execPath, [kit("bin/kit.mjs"), "check"], { cwd: app, encoding: "utf8" });

test("kit check passes when app CSS only adds custom :root tokens", (t) => {
  const app = themedApp(t, ":root { --app-icon-bg: var(--om-accent); }\n");
  const result = check(app);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /OK: theme tokens aren't overridden by :root or \.dark\./);
});

test("kit check fails when :root or .dark overrides theme.css tokens", (t) => {
  const app = themedApp(
    t,
    ":root { --background: oklch(1 0 0); --primary: oklch(0.205 0 0); }\n.dark { --border: oklch(1 0 0 / 10%); }\n",
  );
  const result = check(app);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /src\/index\.css: :root overrides theme\.css tokens: --background, --primary/);
  assert.match(result.stdout, /src\/index\.css: \.dark overrides theme\.css tokens: --border/);
});
