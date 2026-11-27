import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";

const outDir = process.env.SHOT_DIR || "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:43123";
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
}
async function probe() {
  return page.evaluate(() => window.__henglianMotion ?? null);
}
async function waitProbe(predicate, timeout = 8000) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < timeout) {
    last = await probe();
    if (last && predicate(last)) return last;
    await page.waitForTimeout(120);
  }
  return last;
}

try {
  await page.goto(base, { waitUntil: "networkidle" });
  const skip = page.getByRole("button", { name: "先看看" });
  if (await skip.count()) await skip.click();
  const focusVisible = await page.locator("[data-testid^=focus-]").evaluateAll((nodes) => nodes.map((node) => node.innerText.trim()));
  const weekVisible = await page.locator("section[aria-label='本周建议'] button").evaluateAll((nodes) => nodes.map((node) => node.innerText.replace(/\s+/g, " ").trim()));
  record("今日部位按钮没有可见练字", focusVisible.length === 8 && focusVisible.every((text) => text === ""), focusVisible.join(",") || "没有找到部位按钮");
  record("今日周卡没有可见推拉恢复", weekVisible.length === 7 && weekVisible.every((text) => !/推|拉|腿与核心|恢复/.test(text) && /周/.test(text)), weekVisible.join(" | ") || "没有找到周卡");
  await page.screenshot({ path: path.join(outDir, "today-icons.png") });

  const libraryRequests = [];
  page.on("request", (request) => libraryRequests.push(request.url()));
  await page.goto(`${base}/library`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "全部器械" }).click();
  async function openStill(id) {
    const card = page.getByTestId(`library-${id}`);
    await card.scrollIntoViewIfNeeded();
    const toggle = card.getByRole("button", { name: /讲解/ });
    if ((await toggle.innerText()).includes("查看")) await toggle.click();
    const still = card.locator(`[data-pose-still='${id}']`);
    await still.waitFor();
    return { card, still };
  }
  const upper = await openStill("db-floor-press");
  const libraryThree = libraryRequests.filter((url) => /motion-stage|three\.module|node_modules_three|WebGLRenderer/.test(url));
  const pressControls = await upper.card.getByRole("button", { name: /播放|暂停|上一阶段|下一阶段|放慢|阶段/ }).count();
  record("动作库不加载 Three 也没有播放控件", (await page.locator("[data-motion-canvas]").count()) === 0 && libraryThree.length === 0 && pressControls === 0, libraryThree.join(" ") || "没有三维请求");
  const pressBefore = await upper.still.getAttribute("data-pose-signature");
  await upper.still.locator("svg").screenshot({ path: path.join(outDir, "library-floor-press.png") });
  await page.waitForTimeout(1200);
  const pressAfter = await upper.still.getAttribute("data-pose-signature");
  record("卧推静态图等待后不变", Boolean(pressBefore) && pressBefore === pressAfter, "签名未变");
  await page.screenshot({ path: path.join(outDir, "library-pose-ui.png") });

  const squat = await openStill("bw-squat");
  const squatSig = await squat.still.getAttribute("data-pose-signature");
  await squat.still.locator("svg").screenshot({ path: path.join(outDir, "library-squat.png") });
  record("深蹲和卧推不是同一张图", Boolean(squatSig && squatSig !== pressBefore), "已对比");

  const row = await openStill("db-bent-row");
  const rowSig = await row.still.getAttribute("data-pose-signature");
  await row.still.locator("svg").screenshot({ path: path.join(outDir, "library-row.png") });
  record("划船也是另一张固定图", Boolean(rowSig && rowSig !== squatSig && rowSig !== pressBefore), "已对比");

  const ids = await page.locator("[data-testid^=library-]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-testid").replace("library-", "")));
  const missing = [];
  for (const id of ids) {
    const card = page.getByTestId(`library-${id}`);
    await card.scrollIntoViewIfNeeded();
    const toggle = card.getByRole("button", { name: /讲解/ });
    if ((await toggle.innerText()).includes("查看")) await toggle.click();
    const count = await card.locator(`[data-pose-still='${id}'] svg[role='img']`).count();
    if (count !== 1) missing.push(id);
  }
  record("50 个动作都有一张讲解图", ids.length === 50 && missing.length === 0, missing.join(" ") || `${ids.length} 张`);

  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /周.*推/ }).first().click();
  await page.getByTestId("start-workout").click();
  await page.waitForURL("**/train");
  await page.waitForTimeout(1100);
  const reps = page.getByLabel(/第 1 组实际次数/).first();
  if (await reps.count()) await reps.fill("8");
  const beforeTimer = await page.locator("p.font-heading").innerText();
  await page.getByRole("button", { name: "动作讲解" }).first().click();
  await page.locator("[data-motion-canvas]").waitFor({ timeout: 15000 });
  await page.getByTestId("motion-play").click();
  await page.waitForTimeout(1300);
  const afterTimer = await page.locator("p.font-heading").innerText();
  const kept = await reps.inputValue();
  const demo = await waitProbe((item) => item.ok && item.playing === false);
  record("跟练里暂停示范不影响计时和已填次数", afterTimer !== beforeTimer && afterTimer !== "00:00" && kept === "8" && demo?.playing === false, `计时 ${beforeTimer}→${afterTimer}，次数 ${kept}，示范 ${demo?.phase}`);
  await page.screenshot({ path: path.join(outDir, "motion-train.png") });
  const during = await page.evaluate(() => document.querySelectorAll("[data-motion-canvas]").length);
  await page.getByRole("link", { name: "动作" }).click();
  await page.waitForURL("**/library");
  await page.waitForTimeout(400);
  const afterLeave = await page.evaluate(() => window.__henglianMotion?.rafAlive ?? null);
  record("离开训练页后没有留下活动画布", during === 1 && afterLeave === false, `训练中画布 ${during}，离开后 rafAlive ${String(afterLeave)}`);
} catch (error) {
  record("中断", false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close();
  const failed = results.filter((item) => !item.ok);
  console.log(JSON.stringify({ passed: results.length - failed.length, failed: failed.length, results }, null, 2));
  if (failed.length) process.exitCode = 1;
}
