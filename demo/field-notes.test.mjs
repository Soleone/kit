import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/kit.mjs", import.meta.url));
const fixture = new URL("./browser/field-notes/", import.meta.url);

function copyFieldNotes(t) {
  const home = mkdtempSync(join(tmpdir(), "kit-field-notes-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const env = { HOME: home, SRC: join(home, "projects"), PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: "1" };
  const cwd = join(env.SRC, "field-notes");
  cpSync(fixture, cwd, { recursive: true });
  return { cwd, env, encoding: "utf8" };
}

test("Field Notes reports revision drift and previews an upgrade without marking it", (t) => {
  const options = copyFieldNotes(t);
  const marker = join(options.cwd, ".kit.json");
  const before = readFileSync(marker, "utf8");
  const status = spawnSync(process.execPath, [cli, "status"], options);
  assert.equal(status.status, 0, status.stderr);
  assert.match(status.stdout, /field-notes\s+web\s+r8\s+\d+ behind/);

  const upgrade = spawnSync(process.execPath, [cli, "upgrade"], options);
  assert.equal(upgrade.status, 0, upgrade.stderr);
  assert.match(upgrade.stdout, /This project is on r8; the kit is on r\d+/);
  assert.match(upgrade.stdout, /## r9 /);
  assert.equal(readFileSync(marker, "utf8"), before);
});

test("Field Notes spec check uses real citations with either file listing", (t) => {
  const options = copyFieldNotes(t);
  const demoGit = join(options.env.HOME, "git");
  cpSync(new URL("./browser/bin/git", import.meta.url), demoGit);
  chmodSync(demoGit, 0o755);
  const browserOptions = { ...options, env: { ...options.env, PATH: `${options.env.HOME}${delimiter}${options.env.PATH}` } };
  const browser = spawnSync(process.execPath, [cli, "check"], browserOptions);
  assert.equal(browser.status, 0, browser.stdout + browser.stderr);
  assert.match(browser.stdout, /OK: 1 spec rules, 1 cited by tests\./);

  const init = spawnSync("git", ["-c", "init.templateDir=", "init", "--quiet"], options);
  assert.equal(init.status, 0, init.stderr);
  const local = spawnSync(process.execPath, [cli, "check"], options);
  assert.equal(local.status, 0, local.stdout + local.stderr);
  assert.equal(local.stdout, browser.stdout);

  const scenario = join(options.cwd, "tests/scenarios/save-draft.json");
  writeFileSync(scenario, readFileSync(scenario, "utf8").replace("drafts.site-required", "drafts.unknown"));
  const invalid = spawnSync(process.execPath, [cli, "check"], options);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stdout, /tests\/scenarios\/save-draft\.json cites unknown rule drafts\.unknown/);
});
