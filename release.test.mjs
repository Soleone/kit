import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const kit = (path) => fileURLToPath(new URL(path, import.meta.url));

function tauriApp(t) {
  const app = mkdtempSync(join(tmpdir(), "kit-release-"));
  t.after(() => rmSync(app, { recursive: true, force: true }));
  cpSync(kit("demo/browser/field-notes"), app, { recursive: true });
  cpSync(kit("tauri"), app, { recursive: true });
  spawnSync("git", ["init", "--quiet"], { cwd: app });
  return app;
}
const check = (app) => spawnSync(process.execPath, [kit("bin/kit.mjs"), "check"], { cwd: app, encoding: "utf8" });

test("kit check reports a changed release file unless the project allows it", (t) => {
  const app = tauriApp(t);
  assert.match(check(app).stdout, /OK: release files match kit's\./);

  writeFileSync(join(app, ".github/workflows/release.yml"), "name: Mine\n");
  const changed = check(app);
  assert.equal(changed.status, 1);
  assert.match(changed.stdout, /DRIFT {3}\.github\/workflows\/release\.yml/);

  const marker = join(app, ".kit.json");
  writeFileSync(marker, JSON.stringify({ ...JSON.parse(readFileSync(marker, "utf8")), allowDrift: [".github/workflows/release.yml"] }));
  assert.equal(check(app).status, 0);
});
