import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { record } from "@soleone/showcase-capture";
import { buildTerminal, serveTerminal } from "@soleone/showcase-terminal";

const recipe = fileURLToPath(new URL("./browser/", import.meta.url));
const out = fileURLToPath(new URL("../docs/media/kit-demo.webp", import.meta.url));
const build = await mkdtemp(join(tmpdir(), "kit-demo-"));
let server;
try {
  await buildTerminal(recipe, build);
  server = await serveTerminal(build, 0);
  const take = await record({
    url: `http://127.0.0.1:${server.address().port}/`,
    out,
    viewport: { width: 960, height: 660 },
    crop: "iw:362:0:118",
    start: (page) => page.waitFor(`/field-notes\\s+web\\s+r8\\s+\\d+ behind/.test(window.terminalText?.())`, { timeoutMs: 60_000 }),
    async drive(page) {
      await page.sleep(2300);
      await page.run("press", "Control+l");
      await page.click("kit check");
      await page.waitFor(`window.terminalText().includes("OK: 1 spec rules, 1 cited by tests.")`);
      await page.sleep(3000);
      await page.run("press", "Control+l");
      await page.click("kit upgrade | head -n 7");
      await page.waitFor(`window.terminalText().includes("This project is on r8")`);
      await page.sleep(3900);
    },
  });
  console.log(`Wrote ${take.out} (${(take.durationMs / 1000).toFixed(1)} s); frame sheet: ${take.grid}`);
} finally {
  server?.close();
  await rm(build, { recursive: true, force: true });
}
