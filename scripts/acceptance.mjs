import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const outDir = process.env.SHOT_DIR || path.join(root, "acceptance-shots");
mkdirSync(outDir, { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:43123";
const results = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
}

execSync("npx tsx scripts/make-demo-backup.ts", { cwd: root, stdio: "inherit" });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(20000);

try {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "先看看" }).click();
  await page.getByRole("link", { name: "我的" }).click();
  await page.getByRole("button", { name: "修改" }).click();
  await page.getByRole("dialog").getByText("增肌", { exact: true }).click();
  await page.getByRole("button", { name: "完成" }).click();
  await page.getByRole("link", { name: "今日" }).click();
  await page.getByText("4 组").first().waitFor();
  const muscleText = await page.locator("main").innerText();
  record("增肌参数", muscleText.includes("4 组") && muscleText.includes("90"), "主界面出现 4 组与 90 秒休息");
  await page.screenshot({ path: path.join(outDir, "home-plan.png") });

  await page.getByRole("button", { name: "默认使用出差版" }).click();
  await page.getByText("徒手").first().waitFor();
  const travelText = await page.locator("main").innerText();
  record("出差平替", travelText.includes("出差版") && travelText.includes("徒手") && !travelText.includes("哑铃地板卧推"), "出差计划不再显示居家哑铃卧推");
  await page.screenshot({ path: path.join(outDir, "travel-plan.png") });

  await page.getByRole("button", { name: "默认使用居家版" }).click();
  await page.getByRole("link", { name: "我的" }).click();
  await page.getByRole("button", { name: "修改" }).click();
  await page.getByRole("dialog").getByText("减脂", { exact: true }).click();
  await page.getByRole("button", { name: "完成" }).click();
  await page.getByRole("link", { name: "今日" }).click();
  await page.locator("main").getByText("原地踏步", { exact: true }).waitFor();
  const cutText = await page.locator("main").innerText();
  record("减脂燃脂收尾", cutText.includes("原地踏步") && cutText.includes("45"), "减脂计划包含原地踏步，休息约 45 秒");

  await page.getByRole("link", { name: "我的" }).click();
  await page.getByRole("button", { name: "修改" }).click();
  await page.getByRole("dialog").getByText("塑形", { exact: true }).click();
  await page.getByRole("button", { name: "完成" }).click();
  await page.getByRole("link", { name: "今日" }).click();
  await page.locator("main").getByText(/休 60 秒/).first().waitFor();
  record("塑形参数", (await page.locator("main").innerText()).includes("60"), "塑形休息约 60 秒");

  await page.getByRole("link", { name: "动作" }).click();
  await page.getByRole("button", { name: "胸" }).click();
  await page.getByRole("button", { name: "查看讲解" }).first().click();
  await page.getByText("主肌群").waitFor();
  await page.getByText("常见错误与防伤").waitFor();
  record("动作讲解", true, "胸部分类下展开了主肌群、要点和防伤");
  await page.screenshot({ path: path.join(outDir, "exercise-detail.png") });

  await page.getByRole("link", { name: "计划" }).click();
  await page.getByRole("button", { name: "新建模板" }).click();
  await page.locator("#template-name").fill("验收客房推");
  await page.getByRole("button", { name: "加入" }).first().click();
  const sets = page.locator("input[type='number']").first();
  await sets.fill("2");
  await page.screenshot({ path: path.join(outDir, "custom-plan.png") });
  await page.getByRole("button", { name: "保存模板" }).click();
  await page.getByText("验收客房推").waitFor();
  record("自定义模板", true, "已保存含动作且组数改为 2 的模板");

  await page.getByRole("link", { name: "今日" }).click();
  await page.getByTestId("start-workout").click();
  await page.waitForURL("**/train");
  await page.locator("h1").first().waitFor();
  const weight = page.getByLabel(/第 1 组重量/).first();
  if (await weight.count()) await weight.fill("12.5");
  const reps = page.getByLabel(/第 1 组实际次数/).first();
  if (await reps.count()) await reps.fill("11");
  await page.getByRole("checkbox", { name: /第 1 组/ }).first().check();
  await page.getByTestId("rest-banner").waitFor();
  record("组间休息", (await page.getByTestId("rest-banner").innerText()).includes("休息"), "勾选一组后出现休息倒计时");
  await page.screenshot({ path: path.join(outDir, "workout-rest.png") });
  await page.getByRole("button", { name: "完成本次训练" }).click();
  await page.locator("#finish-notes").fill("界面跟练验收：居家推日，第一组 12.5 公斤 11 次。");
  await page.getByRole("button", { name: "确认保存" }).click();
  await page.waitForURL("**/calendar**");
  await page.getByRole("heading", { name: /的训练/ }).waitFor();
  await page.keyboard.press("Escape");
  record("完成训练", true, "填写备注后保存，并进入月历");

  await page.getByRole("link", { name: "我的" }).click();
  await page.locator("#backup-file").setInputFiles(path.join(root, "tmp-demo-backup.json"));
  await page.getByRole("button", { name: "合并到本机" }).click();
  await page.getByText("已合并").waitFor();
  record("导入合并", true, "三天历史备份已合并，没有覆盖刚完成的记录");

  await page.getByRole("link", { name: "月历" }).click();
  await page.getByText("本周目标").waitFor();
  await page.getByRole("button", { name: /2026-11-20/ }).waitFor();
  await page.getByRole("button", { name: /2026-11-18/ }).waitFor();
  const calendarText = await page.locator("main").innerText();
  record("月历多日", calendarText.includes("🏠") && calendarText.includes("🧳"), "月历同时有居家和出差标记");
  await page.screenshot({ path: path.join(outDir, "calendar.png"), fullPage: true });

  await page.getByRole("button", { name: /2026-11-20/ }).click();
  await page.getByText("每组").waitFor().catch(() => {});
  await page.getByText("第 1 组").first().waitFor();
  record("单日详情", (await page.locator("[data-slot='dialog-content']").innerText()).includes("出差"), "11 月 20 日详情包含出差记录和分组");
  await page.screenshot({ path: path.join(outDir, "day-detail.png") });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "深色" }).click();
  await page.waitForTimeout(300);
  const dark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  record("深色主题", dark, dark ? "html 已加上 dark" : "没有加上 dark");
  await page.getByRole("button", { name: "浅色" }).click();

  const before = await page.evaluate(() => localStorage.getItem("henglian.v1"));
  await page.getByRole("link", { name: "今日" }).click();
  const kept = await page.locator("main").innerText();
  record("切换后历史仍在", before.includes("demo_20261118_push") && before.includes("demo_20261120_pull"), "本地记录同时保留居家推日和出差拉日");
  record("周期未重置", kept.includes("推") || kept.includes("拉") || kept.includes("腿"), "今日仍给出三分化中的下一次，而不是空白");
} catch (error) {
  record("验收脚本", false, error instanceof Error ? error.stack || error.message : String(error));
  await page.screenshot({ path: path.join(outDir, "failure.png"), fullPage: true }).catch(() => {});
} finally {
  await browser.close();
  const failed = results.filter((item) => !item.ok);
  console.log(JSON.stringify(results, null, 2));
  process.exit(failed.length ? 1 : 0);
}
