import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";

const outDir = process.env.SHOT_DIR || "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:43123";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
}
try {
  await page.goto(`${base}/library`, { waitUntil: "networkidle" });
  const skip = page.getByRole("button", { name: "先看看" });
  if (await skip.count()) await skip.click();
  await page.getByRole("button", { name: "全部部位" }).click();
  await page.getByRole("button", { name: "全部器械" }).click();
  async function read(id) {
    const card = page.getByTestId(`library-${id}`);
    if ((await card.getByRole("button", { name: /讲解/ }).innerText()).includes("查看")) {
      await card.getByRole("button", { name: "查看讲解" }).click();
    }
    await card.getByText("发力技巧与体感").click();
    return card.getByTestId(`effort-${id}`).innerText();
  }
  const pushFull = await read("bw-pushup");
  const plankFull = await read("bw-plank");
  const marchFull = await read("bw-march");
  record("三种动作不同", pushFull !== plankFull && plankFull !== marchFull && pushFull.includes("胸大肌") && plankFull.includes("呼吸不断") && marchFull.includes("呼吸变深"), "俯卧撑、平板、踏步文案不同");
  record("有氧不把泵感当目标", marchFull.includes("不必把某一块肌肉") && marchFull.includes("说话"), marchFull.split("\n").find((line) => line.startsWith("体感")) || "");
  await page.screenshot({ path: path.join(outDir, "effort-library.png") });

  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /周.*推/ }).first().click();
  await page.locator("article summary").first().click();
  await page.getByText("发力技巧与体感").first().waitFor();
  record("今日入口", (await page.locator("article").innerText()).includes("主肌群"), "今日列表能展开发力");

  await page.getByTestId("start-workout").click();
  await page.waitForURL("**/train");
  await page.waitForTimeout(1100);
  const before = await page.locator("p.font-heading").innerText();
  const reps = page.getByLabel(/第 1 组实际次数/).first();
  if (await reps.count()) await reps.fill("8");
  await page.getByRole("button", { name: "动作讲解" }).first().click();
  await page.getByText("发力技巧与体感").first().click();
  const guide = await page.locator("[data-testid^=effort-]").first().innerText();
  const timer = await page.locator("p.font-heading").innerText();
  const kept = (await reps.count()) ? await reps.inputValue() : "8";
  record("跟练不丢状态", timer !== "00:00" && kept === "8" && guide.includes("主肌群") && guide.includes("起始"), `计时 ${before}→${timer}，次数 ${kept}`);
  await page.screenshot({ path: path.join(outDir, "effort-train.png") });
} catch (error) {
  record("中断", false, error instanceof Error ? error.message : String(error));
  await page.screenshot({ path: path.join(outDir, "effort-failure.png") }).catch(() => {});
} finally {
  await browser.close();
  const failed = results.filter((item) => !item.ok);
  console.log(JSON.stringify({ failed: failed.length, total: results.length }));
  process.exit(failed.length ? 1 : 0);
}
