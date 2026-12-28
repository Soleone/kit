#!/usr/bin/env node
// kit: start projects from Soleone's current best practices and track which revision each one is on.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, matchesGlob, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATES = join(KIT, "templates");
// Files every Tauri app that releases has byte for byte; the app's name comes from its own config.
const RELEASE = join(KIT, "tauri");
const RELEASE_FILES = [".release-it.json", ".github/workflows/release.yml", "scripts/release-assets.mjs", "src-tauri/tauri.release.conf.json"];
// KIT_REGISTRY=http://localhost:3001/r/{name}.json tries unpushed registry changes.
const REGISTRY = process.env.KIT_REGISTRY ?? "https://raw.githubusercontent.com/Soleone/shadcn-components/main/public/r/{name}.json";
const SHADCN = ["dlx", "shadcn@latest"];
const SLUG = /^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+$/;
// A test cites a rule by starting its title with "slug: ", also inside test.each(...)( and test.skipIf(...)(.
const CITATION = /(?:^|\()\s*["'`]([a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+):\s/gm;
// Tests outside JS (JSON scenarios, C++ test macros) have no test( to anchor on: any string starting with "slug: " cites.
const ANY_STRING_CITATION = /["'`]([a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+):\s/g;

const USAGE = `kit: start projects from current best practices

  kit new <name> [-t web]   scaffold ./<name> from a template (default: web)
  kit init [-t web]         scaffold the current empty directory, named after it
  kit check                 a spec whose rules tests cite; vendored shadcn and registry (@soleone, @live) files match upstream; theme tokens aren't overridden; Tauri release files match kit's; no dead code (knip)
  kit status                list projects under $SRC with their kit revision
  kit upgrade [--mark]      show kit changes since this project's revision; --mark records the latest once kit check passes
  kit adopt [-t web]        start tracking an existing project at revision r0 (before kit)
  kit release-setup         give a Tauri app kit's release files, an update signing key and its GitHub secrets
  kit check-windows         type-check a Tauri app's Rust code for Windows from Linux, without building it
  kit stack                 the current pick for each stack dimension, and this project's revision

templates: ${listTemplates().join(", ")}    latest revision: ${latestRevision()}`;

const [command, ...args] = process.argv.slice(2);
const commands = { new: create, init, check, status, upgrade, adopt, stack, "release-setup": releaseSetup, "check-windows": checkWindows };
if (!commands[command]) {
  console.log(USAGE);
  process.exit(command && command !== "help" ? 1 : 0);
}
commands[command](args);

// --- commands

function create(args) {
  const name = args.find((arg) => !arg.startsWith("-") && args[args.indexOf(arg) - 1] !== "-t");
  const template = option(args, "-t") ?? "web";
  if (!name) fail("usage: kit new <name> [-t web]");
  const dir = resolve(name);
  if (existsSync(dir)) fail(`${dir} already exists`);
  scaffold({ dir, name, template, target: name, createIn: dirname(dir) });
  console.log(`\nDone: ${relative(process.cwd(), dir)}\n  cd ${name} && vp dev`);
}

function init(args) {
  const dir = resolve(".");
  if (readdirSync(dir).length > 0) fail(`${dir} is not empty`);
  scaffold({ dir, name: basename(dir), template: option(args, "-t") ?? "web", target: ".", createIn: dir });
  console.log("\nDone. vp dev");
}

/** Runs the upstream generators into dir, then lays the template on top and commits. */
function scaffold({ dir, name, template, target, createIn }) {
  if (!listTemplates().includes(template)) fail(`unknown template "${template}"`);
  requireCommand("vp", "Vite+ is not on PATH. Install it from https://viteplus.dev or source ~/.config/vite-plus/env.");

  step("Scaffolding React + TypeScript with Vite+");
  run("vp", ["create", "vite", "--no-interactive", "--no-git", "--no-hooks", "--no-editor", "--agent", "agents",
    "--package-manager", "pnpm", "--", target, "--template", "react-ts"], createIn);
  for (const demo of ["src/App.css", "src/assets", "public/icons.svg"]) rmSync(join(dir, demo), { recursive: true, force: true });

  step("Tailwind and the @ alias");
  edit(dir, "tsconfig.json", (text) => {
    const json = JSON.parse(text);
    json.compilerOptions = { ...json.compilerOptions, paths: { "@/*": ["./src/*"] } };
    return `${JSON.stringify(json, null, 2)}\n`;
  });
  edit(dir, "tsconfig.app.json", (text) => replaceOnce(text, '"noEmit": true,', '"noEmit": true,\n    "paths": { "@/*": ["./src/*"] },'));
  // vite.config.ts is bundled before it runs, and it imports the theme plugin from src/.
  edit(dir, "tsconfig.node.json", (text) => replaceOnce(text, '"module": "nodenext",', '"module": "esnext",\n    "moduleResolution": "bundler",'));
  writeFileSync(join(dir, "src/index.css"), '@import "tailwindcss";\n');
  run("vp", ["add", "-D", "tailwindcss", "@tailwindcss/vite", "@shadcn/lint", "knip"], dir);

  step("shadcn (base-nova) and the @soleone theme kit");
  run("pnpm", [...SHADCN, "init", "-b", "base", "-p", "nova", "-y", "--no-monorepo"], dir);
  edit(dir, "components.json", (text) => {
    const json = JSON.parse(text);
    json.registries = { ...json.registries, "@soleone": REGISTRY };
    return `${JSON.stringify(json, null, 2)}\n`;
  });
  run("pnpm", [...SHADCN, "add", "@soleone/theme-picker", "@soleone/theme-vite", "-y"], dir);
  edit(dir, "src/index.css", (text) => {
    const imports = '@import "./components/soleone/theme/theme.css";\n@import "./components/soleone/material/material.css";\n';
    const lastImport = [...text.matchAll(/^@import .*\n/gm)].at(-1);
    if (!lastImport) fail("src/index.css has no @import lines to follow");
    const at = lastImport.index + lastImport[0].length;
    const withImports = text.slice(0, at) + imports + text.slice(at);
    // shadcn init writes neutral :root and .dark blocks that beat theme.css's zero-specificity :where() mappings.
    return withImports.replace(/\n*(?::root|\.dark)\s*\{[^}]*\}\n*/g, "\n\n").replace(/\n{3,}/g, "\n\n");
  });
  edit(
    dir,
    "src/index.css",
    (text) => `${text}\n@layer base {\n  button:not(:disabled),\n  [role="button"]:not(:disabled) {\n    cursor: pointer;\n  }\n  html {\n    scrollbar-gutter: stable;\n  }\n}\n`,
  );

  step(`Applying the ${template} template`);
  copyTemplate(join(TEMPLATES, template), dir, name);
  edit(dir, "index.html", (text) => text.replace(/<title>.*<\/title>/, `<title>${name}</title>`));
  writeKitFile(dir, { template, revision: latestRevision(), created: today(), allowDrift: [] });

  step("Formatting and checking");
  run("vp", ["check", "--fix"], dir);
  run("git", ["init", "-q", "-b", "main"], dir);
  run("git", ["add", "-A"], dir);
  run("git", ["commit", "-q", "-m", `chore: scaffold from kit ${template} ${latestRevision()}`], dir);
}

function check() {
  if (!passesChecks(projectRoot())) process.exit(1);
}

function passesChecks(root) {
  const specOk = checkSpec(root);
  const vendoredOk = checkVendored(root);
  const themeOk = checkTheme(root);
  const releaseOk = checkRelease(root);
  const deadCodeOk = checkDeadCode(root);
  return specOk && vendoredOk && themeOk && releaseOk && deadCodeOk;
}

/**
 * spec/ says what the app does as rule tables, and tests cite the rules (r1 step 9, enforced since r9).
 * A rule is a backticked slug in the first column of a table headed "Rule", in any spec file but the
 * README, which only explains the format. Later "Rule" columns cite rules.
 */
function checkSpec(root) {
  console.log("Checking spec/ rules against the tests...");
  if (!existsSync(join(root, "spec/README.md"))) {
    console.log("No spec/README.md. Start from kit's templates/web/spec/ and write the app's behavior as rule tables.");
    return false;
  }
  const rules = new Map();
  const problems = [];
  const specCitations = [];
  for (const path of trackedFiles(root).filter((file) => file.startsWith("spec/") && file.endsWith(".md") && file !== "spec/README.md")) {
    const { definitions, citations } = ruleTables(readFileSync(join(root, path), "utf8"));
    for (const slug of definitions) {
      if (rules.has(slug)) problems.push(`duplicate rule ${slug} in ${path} and ${rules.get(slug)}`);
      else rules.set(slug, path);
    }
    specCitations.push(...citations.map((slug) => [slug, path]));
  }
  for (const [slug, path] of specCitations) if (!rules.has(slug)) problems.push(`${path} cites unknown rule ${slug}`);

  // A project outside JS (a game engine, say) lists its own test globs under "tests" in .kit.json.
  const testGlobs = readKitFile(root)?.tests;
  const isTest = testGlobs ? (file) => testGlobs.some((glob) => matchesGlob(file, glob)) : (file) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file);
  const citation = testGlobs ? ANY_STRING_CITATION : CITATION;
  const tests = trackedFiles(root).filter(isTest);
  const cited = new Set();
  for (const path of tests) {
    for (const match of readFileSync(join(root, path), "utf8").matchAll(citation)) {
      if (rules.has(match[1])) cited.add(match[1]);
      else problems.push(`${path} cites unknown rule ${match[1]}`);
    }
  }
  if (rules.size === 0) problems.push("spec/ defines no rules. Write behavior as tables headed | Rule | When | Then |, one file per area.");
  if (tests.length > 0 && cited.size === 0) problems.push(`${tests.length} test file(s), but no test cites a rule. Start each test title with the slug it proves ("area.behavior: ...").`);

  for (const problem of problems) console.log(problem);
  if (problems.length === 0) console.log(`OK: ${rules.size} spec rules, ${cited.size} cited by tests.`);
  return problems.length === 0;
}

/** Rule definitions (the first "Rule" column) and citations (any later one) in a spec file's tables. */
function ruleTables(text) {
  const definitions = [];
  const citations = [];
  let ruleColumns = null;
  for (const line of text.split("\n")) {
    if (!line.trim().startsWith("|")) {
      ruleColumns = null;
      continue;
    }
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
    if (ruleColumns === null) {
      ruleColumns = cells.flatMap((cell, index) => (cell === "Rule" ? [index] : []));
      continue;
    }
    if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
    for (const index of ruleColumns) {
      const slugs = (cells[index] ?? "").split(",").map((part) => /^`([^`]+)`$/.exec(part.trim())?.[1]).filter((slug) => slug && SLUG.test(slug));
      (index === 0 ? definitions : citations).push(...slugs);
    }
  }
  return { definitions, citations };
}

/** Files git tracks or would track, so build output and other ignored folders never count. */
function trackedFiles(root) {
  const result = spawnSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: root, encoding: "utf8" });
  if (result.status !== 0) fail(`git ls-files failed in ${root}: ${result.stderr}`);
  return result.stdout.split("\n").filter(Boolean);
}

/**
 * theme.css maps --om-* onto shadcn tokens inside :where(:root, [data-theme]) and :where(.dark) at
 * zero specificity, so a :root or .dark block in app CSS silently overrides every palette (r12).
 */
function checkTheme(root) {
  const themeCss = ["src/components/soleone/theme/theme.css", "components/soleone/theme/theme.css"].find((path) => existsSync(join(root, path)));
  if (!themeCss) return true;
  console.log("\nChecking theme tokens...");
  const tokens = themeCssTokens(readFileSync(join(root, themeCss), "utf8"));
  const vendoredCss = /^(?:src\/)?components\/(?:ui|soleone|live)\//;
  const problems = [];
  for (const path of trackedFiles(root).filter((file) => file.endsWith(".css") && !vendoredCss.test(file))) {
    const css = readFileSync(join(root, path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, rawSelector, body] of css.matchAll(/([^{};@]+)\{([^{}]*)\}/g)) {
      const selectors = rawSelector.split(",").map((s) => s.trim());
      const culprit = selectors.find((s) => !s.startsWith(":where(") && /^(?:html)?(?::root|\.dark)(?:\.dark)?$/.test(s));
      if (!culprit) continue;
      const overridden = [...new Set([...body.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1]))].filter((name) => tokens.has(name));
      if (overridden.length === 0) continue;
      const sample = overridden.length > 4 ? `${overridden.slice(0, 4).join(", ")} (+${overridden.length - 4} more)` : overridden.join(", ");
      problems.push(`${path}: ${culprit} overrides theme.css tokens: ${sample}`);
    }
  }
  for (const problem of problems) console.log(problem);
  if (problems.length === 0) {
    console.log("OK: theme tokens aren't overridden by :root or .dark.");
    return true;
  }
  console.log("theme.css maps --om-* inside :where() at zero specificity, so :root and .dark blocks clobber every palette. Remove the stock shadcn :root and .dark blocks.");
  return false;
}

/** Semantic tokens theme.css defines inside :where() blocks (excluding internal --om-* aliases). */
function themeCssTokens(css) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = new Set();
  for (const [, body] of stripped.matchAll(/:where\([^)]*\)\s*\{([^{}]*)\}/g)) {
    for (const [, name] of body.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
      if (!name.startsWith("--om-")) tokens.add(name);
    }
  }
  return tokens;
}

/** Unused files, exports and dependencies, when the project has knip. */
function checkDeadCode(root) {
  if (!existsSync(join(root, "knip.json"))) return true;
  console.log("\nLooking for unused files, exports and dependencies (knip)...");
  const result = spawnSync("pnpm", ["exec", "knip", "--no-progress"], { cwd: root, stdio: ["ignore", "inherit", "inherit"] });
  if (result.status === 0) console.log("OK: no dead code.");
  return result.status === 0;
}

/** Tauri apps that release (r11) keep kit's release files as they are, so a fix here reaches all of them. */
function checkRelease(root) {
  if (!existsSync(join(root, "src-tauri/tauri.release.conf.json"))) return true;
  console.log("\nComparing the release files with kit's...");
  const drifted = ownedReleaseFiles(root).filter((path) => {
    const file = join(root, path);
    return !existsSync(file) || readFileSync(file, "utf8") !== readFileSync(join(RELEASE, path), "utf8");
  });
  for (const path of drifted) console.log(`DRIFT   ${path}`);
  if (drifted.length === 0) console.log("OK: release files match kit's.");
  else console.log(`Copy them from ${RELEASE}, or list a file this app needs its own version of under "allowDrift" in .kit.json.`);
  return drifted.length === 0;
}

function ownedReleaseFiles(root) {
  const allowed = readKitFile(root)?.allowDrift ?? [];
  return RELEASE_FILES.filter((path) => !allowed.includes(path));
}

function checkVendored(root) {
  const kit = readKitFile(root);
  const uiDir = ["src/components/ui", "components/ui"].find((path) => existsSync(join(root, path)));
  const stock = uiDir ? readdirSync(join(root, uiDir)).filter((file) => /\.tsx?$/.test(file)).map((file) => file.replace(/\.tsx?$/, "")) : [];
  // Each registry in components.json vendors its items into components/<namespace>/<item>/.
  const registryItems = registryNamespaces(root).flatMap((namespace) => {
    const dir = [`src/components/${namespace}`, `components/${namespace}`].find((path) => existsSync(join(root, path)));
    return dir ? readdirSync(join(root, dir)).map((item) => `@${namespace}/${item}`) : [];
  });
  if (stock.length + registryItems.length === 0) {
    console.log("No vendored components found.");
    return true;
  }

  // Registry items get one dry run each: with rsc false, shadcn strips "use client" from only every
  // other file and reports drift that isn't there (shadcn-ui/ui#12381, see TODO.md).
  console.log(`Comparing ${stock.length + registryItems.length} items with upstream...`);
  const batches = [...(stock.length ? [stock] : []), ...registryItems.map((item) => [item])];
  const output = batches.map((batch) => {
    const result = spawnSync("pnpm", [...SHADCN, "add", ...batch, "--dry-run"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const text = `${result.stdout}${result.stderr}`.replace(/\x1b\[[0-9;]*m/g, "");
    if (result.status !== 0) fail(`shadcn dry run of ${batch.join(" ")} failed:\n${text}`);
    return text;
  }).join("\n");

  const allowed = new Set(kit?.allowDrift ?? []);
  const unique = (paths) => [...new Set(paths)];
  const drifted = unique([...output.matchAll(/~ (\S+)\s+overwrite/g)].map((match) => match[1])).filter((path) => differsFromUpstream(root, path));
  const missing = unique([...output.matchAll(/\+ (\S+\.\w+)\s+create/g)].map((match) => match[1]));
  const failing = drifted.filter((path) => !allowed.has(path));

  for (const path of drifted) console.log(`${allowed.has(path) ? "allowed" : "DRIFT  "} ${path}`);
  for (const path of missing) console.log(`missing ${path}`);
  if (failing.length === 0) {
    console.log(`OK: vendored files match upstream${allowed.size ? ` (${allowed.size} allowed in .kit.json)` : ""}.`);
    return true;
  }

  console.log(`
${failing.length} file(s) differ from upstream. Either upstream moved on (update with
  pnpm dlx shadcn@latest add <item> --overwrite) or the file was edited locally: move the change
into a wrapper or tokens, or list the path under "allowDrift" in .kit.json. See a diff with
  pnpm dlx shadcn@latest add <item> --diff <path>`);
  return false;
}

/** The registry namespaces in components.json, without the @: soleone, live. */
function registryNamespaces(root) {
  const file = join(root, "components.json");
  if (!existsSync(file)) return [];
  return Object.keys(JSON.parse(readFileSync(file, "utf8")).registries ?? {}).map((name) => name.replace(/^@/, ""));
}

/**
 * Whether a file the dry run reported really differs. shadcn strips "use client" from only every
 * other file (shadcn-ui/ui#12381), so the file's own diff must show more than that line.
 */
function differsFromUpstream(root, path) {
  const registry = registryNamespaces(root).map((namespace) => path.match(new RegExp(`components/(${namespace})/([^/]+)/`))).find(Boolean);
  const item = registry ? `@${registry[1]}/${registry[2]}` : path.split("/").pop().replace(/\.\w+$/, "");
  const result = spawnSync("pnpm", [...SHADCN, "add", item, "--dry-run", "--diff", path], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const text = `${result.stdout}${result.stderr}`.replace(/\x1b\[[0-9;]*m/g, "");
  if (result.status !== 0) fail(`shadcn diff of ${path} failed:\n${text}`);
  // Diff lines sit inside a nested box: "│ │ -removed", "│ │ +added".
  const changed = text.split("\n").filter((line) => /^│ │ [-+]/.test(line) && !/^│ │ (---|\+\+\+) /.test(line)).map((line) => line.slice(4));
  return changed.some((line) => !/^[-+]\s*("use client"\s*)?$/.test(line));
}

function status() {
  const src = process.env.SRC ?? join(homedir(), "src");
  const latest = latestRevision();
  const projects = findKitFiles(src, 4);
  if (projects.length === 0) return console.log(`No projects with .kit.json under ${src}.`);
  for (const dir of projects) {
    const { template, revision } = readKitFile(dir);
    const behind = revisionNumber(latest) - revisionNumber(revision);
    const spec = existsSync(join(dir, "spec/README.md")) ? "" : "   no spec";
    console.log(`${relative(src, dir).padEnd(32)} ${template.padEnd(6)} ${revision.padEnd(4)} ${behind > 0 ? `${behind} behind` : "latest"}${spec}`);
  }
}

function upgrade(args) {
  const root = projectRoot();
  const kit = readKitFile(root) ?? fail("No .kit.json here. Use kit adopt first.");
  const latest = latestRevision();
  if (args.includes("--mark")) {
    // A revision is only applied when its checks pass; marking it anyway is how a project skips steps.
    if (!passesChecks(root)) fail(`kit check fails, so ${relative(process.cwd(), root) || "."} stays on ${kit.revision}. Fix what it lists, then mark again.`);
    writeKitFile(root, { ...kit, revision: latest });
    return console.log(`Marked ${relative(process.cwd(), root) || "."} as ${latest}.`);
  }
  const entries = changelog().filter((entry) => revisionNumber(entry.revision) > revisionNumber(kit.revision));
  if (entries.length === 0) return console.log(`Up to date (${kit.revision}).`);
  console.log(`This project is on ${kit.revision}; the kit is on ${latest}. Apply these, oldest first, then run kit upgrade --mark.\n`);
  for (const entry of entries.reverse()) console.log(entry.text);
}

function adopt(args) {
  const root = resolve(".");
  const template = option(args, "-t") ?? "web";
  if (existsSync(join(root, ".kit.json"))) fail(".kit.json already exists");
  writeKitFile(root, { template, revision: "r0", created: today(), allowDrift: [] });
  console.log(`Tracking ${root} as ${template} r0. Run kit upgrade to see what to bring over.`);
}

/**
 * Everything about a Tauri app's releases that isn't app code. Safe to repeat: it reuses an existing
 * key, because installed apps only accept updates signed with the key they were built with.
 */
function releaseSetup() {
  const root = projectRoot();
  const configFile = join(root, "src-tauri/tauri.conf.json");
  if (!existsSync(configFile)) fail("No src-tauri/tauri.conf.json here.");
  const config = JSON.parse(readFileSync(configFile, "utf8"));
  const repository = capture("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"], root);

  const secrets = join(process.env.DATA ?? join(homedir(), "data"), "secrets", basename(repository));
  const key = join(secrets, "updater.key");
  const passwordFile = join(secrets, "updater.password");
  const builtWith = config.plugins?.updater?.pubkey;
  if (!existsSync(key)) {
    if (builtWith) fail(`tauri.conf.json has an update key, but ${key} is missing. Restore it; a new key would cut off installed apps.`);
    step(`Creating the update signing key in ${secrets}`);
    createSigningKey({ root, secrets, key, passwordFile, productName: config.productName });
  }
  const pubkey = readFileSync(`${key}.pub`, "utf8").trim();
  if (builtWith && builtWith !== pubkey) fail(`${key}.pub isn't the key in tauri.conf.json. Installed apps only accept the one in tauri.conf.json.`);

  step("Release files and updater config");
  for (const path of ownedReleaseFiles(root)) cpSync(join(RELEASE, path), join(root, path));
  if (!builtWith) {
    const endpoints = [`https://github.com/${repository}/releases/latest/download/latest.json`];
    config.plugins = { ...config.plugins, updater: { pubkey, endpoints, windows: { installMode: "passive" } } };
    writeFileSync(configFile, `${JSON.stringify(config, null, 2)}\n`);
  }

  step(`Actions secrets of ${repository}`);
  const setSecret = (name, file) => capture("gh", ["secret", "set", name, "--repo", repository], root, readFileSync(file, "utf8"));
  setSecret("TAURI_SIGNING_PRIVATE_KEY", key);
  setSecret("TAURI_SIGNING_PRIVATE_KEY_PASSWORD", passwordFile);
  console.log(`\nDone. Back up ${secrets}, then follow r11 in kit's CHANGELOG.md for the app code.`);
}

function createSigningKey({ root, secrets, key, passwordFile, productName }) {
  mkdirSync(secrets, { recursive: true, mode: 0o700 });
  const password = randomBytes(36).toString("base64url");
  capture("pnpm", ["exec", "tauri", "signer", "generate", "--ci", "--password", password, "--write-keys", key], root);
  writeFileSync(passwordFile, password, { mode: 0o600 });
  for (const file of [key, `${key}.pub`]) chmodSync(file, 0o600);
  const readme = readFileSync(join(KIT, "release-secrets.md"), "utf8").replaceAll("__NAME__", productName);
  writeFileSync(join(secrets, "README.md"), readme, { mode: 0o600 });
}

/**
 * Clippy links nothing, so the mingw tools that build scripts call only have to leave an output file.
 * Catches Windows compile errors before the release workflow does.
 */
function checkWindows() {
  const app = join(projectRoot(), "src-tauri");
  if (!existsSync(app)) fail("No src-tauri here.");
  const stubs = mkdtempSync(join(tmpdir(), "kit-mingw-"));
  for (const tool of ["gcc", "g++", "ar", "windres"]) cpSync(join(KIT, "bin/mingw-stub.sh"), join(stubs, `x86_64-w64-mingw32-${tool}`));
  const result = spawnSync("cargo", ["clippy", "--tests", "--target", "x86_64-pc-windows-gnu"], {
    cwd: app,
    stdio: "inherit",
    env: { ...process.env, PATH: `${stubs}:${process.env.PATH}` },
  });
  rmSync(stubs, { recursive: true });
  if (result.status !== 0) process.exit(1);
}

/** Meant for an agent starting work: the picks, plus where this project stands if kit tracks it. */
function stack() {
  console.log(readFileSync(join(KIT, "STACK.md"), "utf8").trimEnd());
  const kit = readKitFile(resolve("."));
  const latest = latestRevision();
  if (!kit) return console.log(`\nNo .kit.json here. Start with kit new, kit init or kit adopt (latest: ${latest}).`);
  const behind = revisionNumber(latest) - revisionNumber(kit.revision);
  console.log(`\nThis project: ${kit.template} ${kit.revision}, ${behind > 0 ? `${behind} behind ${latest}. Run kit upgrade.` : "on the latest revision."}`);
}

// --- revisions

function changelog() {
  const text = readFileSync(join(KIT, "CHANGELOG.md"), "utf8");
  return text.split(/^(?=## r\d+)/m).filter((part) => part.startsWith("## r")).map((part) => ({ revision: part.match(/^## (r\d+)/)[1], text: part.trim() }));
}
function latestRevision() {
  return changelog()[0]?.revision ?? "r0";
}
function revisionNumber(revision) {
  return Number(String(revision).replace(/^r/, "")) || 0;
}

// --- project files

function projectRoot() {
  for (let dir = resolve("."); ; dir = dirname(dir)) {
    if (existsSync(join(dir, "package.json")) || existsSync(join(dir, ".kit.json"))) return dir;
    if (dir === dirname(dir)) fail("Not inside a project (no package.json or .kit.json found).");
  }
}
function readKitFile(dir) {
  const path = join(dir, ".kit.json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined;
}
function writeKitFile(dir, kit) {
  writeFileSync(join(dir, ".kit.json"), `${JSON.stringify(kit, null, 2)}\n`);
}
function findKitFiles(dir, depth) {
  if (depth < 0) return [];
  const found = existsSync(join(dir, ".kit.json")) ? [dir] : [];
  let entries = [];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    found.push(...findKitFiles(join(dir, entry.name), depth - 1));
  }
  return found;
}

/** Copies a template over the project, filling in __NAME__. AGENTS.kit.md goes above Vite+'s AGENTS.md. */
function copyTemplate(from, to, name) {
  for (const entry of readdirSync(from, { recursive: true })) {
    const source = join(from, entry);
    if (statSync(source).isDirectory()) continue;
    const text = readFileSync(source, "utf8").replaceAll("__NAME__", name);
    if (entry === "AGENTS.kit.md") {
      const agents = join(to, "AGENTS.md");
      writeFileSync(agents, `${text}\n${existsSync(agents) ? readFileSync(agents, "utf8") : ""}`);
      continue;
    }
    cpSync(source, join(to, entry));
    writeFileSync(join(to, entry), text);
  }
}

// --- helpers

function edit(dir, file, change) {
  const path = join(dir, file);
  writeFileSync(path, change(readFileSync(path, "utf8")));
}
function replaceOnce(text, search, replacement) {
  if (!text.includes(search)) fail(`expected to find ${search}; the upstream template changed, update kit`);
  return text.replace(search, replacement);
}
function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, { cwd, stdio: ["ignore", "inherit", "inherit"] });
  if (result.status !== 0) fail(`${cmd} ${args.join(" ")} failed in ${cwd}`);
}
/** Runs quietly. A failure names only the command, since its arguments can hold a password. */
function capture(cmd, args, cwd, input = "") {
  const result = spawnSync(cmd, args, { cwd, input, encoding: "utf8" });
  if (result.status !== 0) fail(`${cmd} ${args[0]} ${args[1]} failed in ${cwd}:\n${result.stderr ?? result.error}`);
  return result.stdout.trim();
}
function requireCommand(cmd, message) {
  if (spawnSync(cmd, ["--version"], { stdio: "ignore" }).error) fail(message);
}
function option(args, flag) {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}
function listTemplates() {
  return readdirSync(TEMPLATES);
}
function today() {
  return new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD in local time
}
function step(message) {
  console.log(`\n== ${message}`);
}
function fail(message) {
  console.error(`kit: ${message}`);
  process.exit(1);
}
