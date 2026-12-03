import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";

const outDir = process.env.SHOT_DIR || "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:43123";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const external = [];
const missing = [];
page.on("request", (request) => {
  if (request.resourceType() === "image" && !request.url().startsWith(base) && !request.url().startsWith("data:")) external.push(request.url());
});
page.on("response", (response) => {
  if (response.url().includes("/exercises/") && response.status() >= 400) missing.push(response.url());
});
const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
}
try {
  await page.goto(base, { waitUntil: "networkidle" });
  const skip = page.getByRole("button", { name: "先看看" });
  if (await skip.count()) await skip.click();
  const focus = await page.locator("[data-testid^=focus-]").evaluateAll((nodes) => nodes.map((node) => ({
    visible: node.innerText.replace(/\s+/g, ""),
    label: node.getAttribute("aria-label") ?? "",
    icon: node.querySelector("img")?.getAttribute("src") ?? "",
  })));
  record("八个部位是不同示意图且没有可见类别字", focus.length === 8 && focus.every((item) => item.visible === "" && item.icon.length > 0) && new Set(focus.map((item) => item.label)).size === 8 && new Set(focus.map((item) => item.icon)).size === 8, focus.map((item) => `${item.label}:${item.visible || "无可见字"}`).join(" "));
  const days = await page.locator("section[aria-label='本周建议'] button").evaluateAll((nodes) => nodes.map((node) => ({
    visible: node.innerText.replace(/\s+/g, " ").trim(),
    label: node.getAttribute("aria-label") ?? "",
    icon: node.querySelectorAll("img").length,
  })));
  const categoryWord = /推|拉|腿与核心|恢复/;
  record("周卡保留周几，类别改成不同的图", days.length === 7 && days.every((day) => day.icon >= 1 && /周/.test(day.visible) && !categoryWord.test(day.visible) && categoryWord.test(day.label)), days.map((day) => day.visible).join(" | "));
  await page.screenshot({ path: path.join(outDir, "muscle-today.png") });

  await page.goto(`${base}/library`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "全部器械" }).click();
  async function openMap(id) {
    const card = page.getByTestId(`library-${id}`);
    await card.scrollIntoViewIfNeeded();
    if ((await card.getByRole("button", { name: /讲解/ }).innerText()).includes("查看")) {
      await card.getByRole("button", { name: "查看讲解" }).click();
    }
    const map = card.getByTestId(`muscle-map-${id}`);
    await map.waitFor();
    return map;
  }
  const row = await openMap("db-bent-row");
  const rowText = await row.innerText();
  record("划船标在背面背阔肌", (await row.getAttribute("data-views")) === "back" && rowText.includes("背阔肌") && !rowText.includes("胸大肌"), rowText.split("\n").slice(-4).join(" / "));
  await row.screenshot({ path: path.join(outDir, "muscle-row.png") });
  const curl = await openMap("db-curl");
  record("弯举标肱二头肌", (await curl.getAttribute("data-views")) === "front" && (await curl.innerText()).includes("肱二头肌"), "正面");
  const lateral = await openMap("db-lateral");
  record("侧平举标三角肌中束", (await lateral.innerText()).includes("三角肌中束"), "中束");
  const march = await openMap("bw-march");
  record("踏步是协同不是单点", (await march.innerText()).includes("协同") && !(await march.innerText()).includes("主发力"), "多肌群");
  await page.screenshot({ path: path.join(outDir, "muscle-library.png") });

  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /周.*推/ }).first().click();
  await page.getByTestId("start-workout").click();
  await page.waitForURL("**/train");
  await page.waitForTimeout(1100);
  const reps = page.getByLabel(/第 1 组实际次数/).first();
  if (await reps.count()) await reps.fill("8");
  const map = page.locator("[data-testid^=muscle-map-]").first();
  await map.waitFor();
  const timer = await page.locator("p.font-heading").innerText();
  record("跟练能看到肌肉图且次数还在", timer !== "00:00" && (await reps.inputValue()) === "8" && (await map.innerText()).includes("胸大肌"), timer);
  await page.screenshot({ path: path.join(outDir, "muscle-train.png") });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${base}/calendar`, { waitUntil: "networkidle" });
  const box = await page.getByTestId("month-grid").boundingBox();
  record("月历仍在 1280 窗口内", Boolean(box && box.y + box.height <= 800), `底 ${Math.round((box?.y || 0) + (box?.height || 0))}`);
  await page.screenshot({ path: path.join(outDir, "muscle-calendar.png") });
  record("没有远程图片或 404", external.length === 0 && missing.length === 0, `外部 ${external.length}，404 ${missing.length}`);
} catch (error) {
  record("中断", false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close();
  const failed = results.filter((item) => !item.ok);
  console.log(JSON.stringify({ failed: failed.length, total: results.length }));
  process.exit(failed.length ? 1 : 0);
}
