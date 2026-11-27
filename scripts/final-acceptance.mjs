import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const outDir = process.env.SHOT_DIR || path.join(root, "acceptance-shots");
mkdirSync(outDir, { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:43123";
const results = [];
const imageLog = [];

function record(id, name, ok, detail) {
  results.push({ id, name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${name}: ${detail}`);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(25000);
const externalImages = [];
const brokenAssets = [];
page.on("request", (request) => {
  const url = request.url();
  if (request.resourceType() === "image" && !url.startsWith(base) && !url.startsWith("data:")) externalImages.push(url);
});
page.on("response", (response) => {
  if (response.url().includes("/exercises/") && response.status() >= 400) brokenAssets.push(`${response.status()} ${response.url()}`);
});

async function dismiss() {
  const skip = page.getByRole("button", { name: "先看看" });
  if (await skip.count()) await skip.click();
}

async function saveHistoryDate(date, minutes) {
  await page.getByRole("button", { name: "修改这条记录" }).click();
  await page.locator("#edit-date").fill(date);
  await page.locator("#edit-minutes").fill(String(minutes));
  await page.getByRole("button", { name: "保存修改" }).click();
  await page.getByRole("button", { name: "修改这条记录" }).first().waitFor();
}

try {
  await page.goto(base, { waitUntil: "networkidle" });
  await dismiss();
  await page.getByRole("link", { name: "我的" }).click();
  await page.getByRole("button", { name: "修改" }).click();
  await page.getByRole("dialog").getByText("增肌", { exact: true }).click();
  await page.getByRole("button", { name: "完成" }).click();
  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: /周.*推/ }).first().click();
  await page.locator("article > ol").getByText("哑铃地板卧推").waitFor();
  const muscle = await page.locator("article").innerText();
  const dose = await page.locator("[data-prescription]").first().getAttribute("aria-label");
  record("T2", "增肌参数", Boolean(dose && dose.includes("4 组") && dose.includes("90")), dose ?? muscle.split("\n").slice(0, 8).join(" | "));
  await page.screenshot({ path: path.join(outDir, "01-home-push.png") });

  await page.getByRole("button", { name: "默认使用出差版" }).click();
  await page.locator("article > ol").getByText("标准俯卧撑").waitFor();
  const travelPush = await page.locator("article > ol").innerText();
  record("T1", "出差平替推日", !travelPush.includes("哑铃") && travelPush.includes("俯卧撑"), travelPush.split("\n")[0]);
  await page.screenshot({ path: path.join(outDir, "02-travel-push.png") });
  await page.getByRole("button", { name: "默认使用居家版" }).click();

  await page.getByRole("link", { name: "我的" }).click();
  await page.getByRole("button", { name: "修改" }).click();
  await page.getByRole("dialog").getByText("塑形", { exact: true }).click();
  await page.getByRole("button", { name: "完成" }).click();
  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: /周.*推/ }).first().click();
  const shape = await page.locator("article").innerText();
  record("T2b", "塑形休息", shape.includes("60"), "塑形卡片含 60 秒");

  await page.getByRole("link", { name: "我的" }).click();
  await page.getByRole("button", { name: "修改" }).click();
  await page.getByRole("dialog").getByText("减脂", { exact: true }).click();
  await page.getByRole("button", { name: "完成" }).click();
  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: /周.*推/ }).first().click();
  await page.locator("article > ol").getByText("原地踏步").waitFor();
  const cut = await page.locator("article").innerText();
  record("T2c", "减脂收尾", cut.includes("原地踏步") && cut.includes("45"), "减脂推日含原地踏步与 45 秒");

  await page.getByRole("link", { name: "我的" }).click();
  await page.getByRole("button", { name: "修改" }).click();
  await page.getByRole("dialog").getByText("塑形", { exact: true }).click();
  await page.getByRole("button", { name: "完成" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "今日" }).click();

  const focuses = ["chest", "back", "shoulders", "glutes", "legs", "arms", "core", "conditioning"];
  await page.screenshot({ path: path.join(outDir, "00-eight-parts.png") });
  for (const modeName of ["默认使用居家版", "默认使用出差版"]) {
    await page.getByRole("button", { name: modeName }).click();
    for (const focus of focuses) {
      await page.getByTestId(`focus-${focus}`).click();
      const count = await page.locator("article > ol > li").count();
      const text = await page.locator("article > ol").innerText();
      const travel = modeName.includes("出差");
      const bad = travel && text.includes("哑铃");
      record(`F-${focus}-${travel ? "travel" : "home"}`, "专项数量与器械", count >= 4 && count <= 6 && !bad, `${count} 个；${text.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 3).join(" / ")}`);
      if (["chest", "back", "glutes"].includes(focus)) {
        await page.screenshot({ path: path.join(outDir, `focus-${focus}-${travel ? "travel" : "home"}.png`) });
      }
    }
  }
  await page.getByRole("button", { name: "默认使用出差版" }).click();
  await page.getByTestId("focus-back").click();
  await page.screenshot({ path: path.join(outDir, "03-back-travel.png") });
  await page.getByRole("button", { name: "默认使用居家版" }).click();
  await page.getByTestId("focus-glutes").click();
  await page.locator("article > ol").getByText("哑铃臀桥").waitFor();
  await page.screenshot({ path: path.join(outDir, "04-glutes-home.png") });
  await page.getByTestId("focus-chest").click();
  await page.screenshot({ path: path.join(outDir, "05-chest-home.png") });

  const beforeDrag = await page.locator("article > ol > li").first().innerText();
  const first = page.locator("article > ol > li").nth(0);
  const second = page.locator("article > ol > li").nth(1);
  await first.dragTo(second);
  await page.waitForTimeout(300);
  const afterDrag = await page.locator("article > ol > li").first().innerText();
  record("T3drag", "鼠标拖拽", beforeDrag !== afterDrag, `拖前 ${beforeDrag.split("\n")[0]}；拖后 ${afterDrag.split("\n")[0]}`);
  await page.screenshot({ path: path.join(outDir, "06-drag.png") });
  const orderAfterDrag = afterDrag.split("\n")[0].replace("⋮⋮", "").trim();
  await page.getByText("从动作库加入").click();
  const todayPicker = page.getByTestId("today-picker");
  await todayPicker.getByRole("textbox", { name: "搜索" }).fill("死虫");
  await todayPicker.getByRole("button", { name: "加入", exact: true }).click();
  await page.screenshot({ path: path.join(outDir, "12-today-picker.png") });
  const afterAdd = await page.locator("article > ol > li").count();
  await page.locator("article > ol > li").last().getByRole("button", { name: "移除" }).click();
  const afterRemove = await page.locator("article > ol > li").count();
  record("T3edit", "动作库增删", afterAdd === 6 && afterRemove === 5, `加入后 ${afterAdd}，移除后 ${afterRemove}`);
  await page.getByRole("button", { name: "保存为可复用训练" }).click();
  await page.getByRole("heading", { name: "计划与模板" }).waitFor();
  await page.getByRole("button", { name: "编辑" }).first().click();
  const templatePicker = page.getByTestId("template-picker");
  await templatePicker.getByRole("button", { name: "臀", exact: true }).click();
  await templatePicker.getByRole("textbox", { name: "搜索" }).fill("臀桥");
  const templateList = await templatePicker.innerText();
  record("PICK", "模板选择器臀筛选", templateList.includes("臀桥") && !templateList.includes("高脚杯"), templateList.split("\n").slice(0, 6).join(" / "));
  await page.getByRole("button", { name: "取消" }).click();
  const savedName = await page.locator("main").innerText();
  record("T3save", "保存模板", savedName.includes("练胸") && savedName.includes(orderAfterDrag), `计划页含练胸，首位 ${orderAfterDrag}`);
  await page.reload({ waitUntil: "networkidle" });
  await dismiss();
  await page.getByRole("link", { name: "计划" }).click();
  await page.getByRole("heading", { name: "计划与模板" }).waitFor();
  const afterRefresh = await page.locator("main").innerText();
  record("T3refresh", "刷新后顺序仍在", afterRefresh.includes("练胸") && afterRefresh.includes(orderAfterDrag), `刷新后模板文本含 ${orderAfterDrag}`);
  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: "默认使用出差版" }).click();
  await page.getByRole("link", { name: "计划" }).click();
  await page.getByRole("button", { name: "显示全部计划" }).click();
  const afterMode = await page.locator("main").innerText();
  record("T3mode", "切换模式不丢模板", afterMode.includes("练胸"), "出差版仍能看到已保存的练胸模板");
  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: "默认使用出差版" }).click();
  await page.getByTestId("focus-chest").click();
  await page.getByText("从动作库加入").click();
  const travelPicker = page.getByTestId("today-picker");
  await travelPicker.getByRole("button", { name: "清除筛选" }).click();
  const travelPickerText = await travelPicker.innerText();
  record("PICK", "出差清除筛选仍无哑铃", !travelPickerText.includes("哑铃地板卧推") && travelPickerText.includes("徒手"), "清除后仍只列出徒手");
  await page.getByRole("button", { name: "默认使用居家版" }).click();

  await page.getByRole("link", { name: "动作" }).click();
  await page.getByRole("button", { name: "全部部位" }).click();
  await page.getByRole("button", { name: "全部器械" }).click();
  await page.getByRole("button", { name: "胸", exact: true }).click();
  await page.getByRole("button", { name: "查看讲解" }).first().click();
  await page.getByText("主肌群").waitFor();
  await page.screenshot({ path: path.join(outDir, "07-exercise-detail.png") });
  await page.getByRole("button", { name: "全部部位" }).click();

  const ids = await page.evaluate(() => [...document.querySelectorAll("[data-testid^=library-]")].map((node) => node.getAttribute("data-testid").replace("library-", "")));
  for (const id of ids) {
    const card = page.getByTestId(`library-${id}`);
    const toggle = card.getByRole("button", { name: /讲解/ });
    if ((await toggle.innerText()).includes("查看")) await toggle.click();
    const image = card.locator("[data-demo-image]");
    await image.waitFor();
    const info = await image.evaluate(async (img) => {
      if (!img.complete) {
        await new Promise((resolve) => {
          img.addEventListener("load", () => resolve(true), { once: true });
          img.addEventListener("error", () => resolve(false), { once: true });
        });
      }
      if (typeof img.decode === "function") {
        try { await img.decode(); } catch { /* 解码失败时仍记录尺寸 */ }
      }
      const box = img.getBoundingClientRect();
      return {
        complete: img.complete,
        width: img.naturalWidth,
        height: img.naturalHeight,
        src: img.getAttribute("src"),
        visible: box.width > 0 && box.height > 0,
      };
    });
    const ok = info.complete && info.width > 0 && info.visible && info.src?.startsWith("/exercises/");
    const videoCount = await card.getByRole("button", { name: "🎬 查看真人视频示范" }).count();
    imageLog.push({ id, ...info, ok, videoCount });
    if (!ok) record("IMG", id, false, JSON.stringify(info));
    if (videoCount !== 1) record("VID", id, false, `视频按钮 ${videoCount}`);
  }
  const failedImages = imageLog.filter((item) => !item.ok);
  record("IMG", "全部动作本地图", failedImages.length === 0 && brokenAssets.length === 0, `${imageLog.length} 张检查，失败 ${failedImages.length}，资源 404 ${brokenAssets.length}，外部图片请求 ${externalImages.length}`);
  const pairCard = page.getByTestId("library-db-hip-thrust");
  if ((await pairCard.getByRole("button", { name: /讲解/ }).innerText()).includes("查看")) await pairCard.getByRole("button", { name: /讲解/ }).click();
  await pairCard.locator("[data-demo-image]").waitFor();
  await page.screenshot({ path: path.join(outDir, "07b-licensed-pair.png") });
  const svgCard = page.getByTestId("library-bw-squat");
  if ((await svgCard.getByRole("button", { name: /讲解/ }).innerText()).includes("查看")) await svgCard.getByRole("button", { name: /讲解/ }).click();
  await svgCard.locator("[data-demo-image]").waitFor();
  await page.screenshot({ path: path.join(outDir, "07c-svg-fallback.png") });
  const stillCard = page.getByTestId("library-bw-pushup");
  if ((await stillCard.getByRole("button", { name: /讲解/ }).innerText()).includes("查看")) await stillCard.getByRole("button", { name: /讲解/ }).click();
  const fallbackSrc = await page.evaluate(async () => {
    const card = document.querySelector("[data-testid='library-bw-pushup']");
    const first = card?.querySelector("[data-demo-image]");
    if (!first) return "打开后没有图片";
    first.setAttribute("src", "/exercises/does-not-exist.png");
    first.dispatchEvent(new Event("error"));
    const started = Date.now();
    while (Date.now() - started < 2000) {
      const current = card.querySelector("[data-demo-image]");
      const src = current?.getAttribute("src") || "";
      if (src.endsWith(".svg")) return src;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return card.querySelector("[data-demo-image]")?.getAttribute("src") || "没有回退";
  });
  record("IMG", "onError回退到本地SVG", Boolean(fallbackSrc?.startsWith("/exercises/bw-pushup/") && fallbackSrc.endsWith(".svg")), fallbackSrc || "没有 src");
  const videosOk = imageLog.every((item) => item.videoCount === 1);
  record("VID", "每个详情都有搜索入口", videosOk, `${imageLog.filter((item) => item.videoCount === 1).length}/${imageLog.length}`);
  const opened = await page.evaluate(() => {
    const captured = [];
    const original = window.open;
    window.open = (url) => { captured.push(String(url)); return null; };
    const target = [...document.querySelectorAll("[data-testid='library-bw-pushup'] button")].find((node) => node.textContent?.includes("查看真人视频示范"));
    target?.click();
    window.open = original;
    return captured;
  });
  record("VID", "哔哩哔哩搜索页编码", opened.some((url) => url.startsWith("https://search.bilibili.com/all?keyword=") && url.includes(encodeURIComponent("Push-Up"))), opened[0] || "没有打开地址");
  const reducedContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto(`${base}/library`, { waitUntil: "networkidle" });
  const reducedSkip = reducedPage.getByRole("button", { name: "先看看" });
  if (await reducedSkip.count()) await reducedSkip.click();
  await reducedPage.getByRole("button", { name: "全部部位" }).click();
  await reducedPage.getByTestId("library-bw-squat").getByRole("button", { name: "查看讲解" }).click();
  await reducedPage.waitForTimeout(1200);
  const reducedCaption = await reducedPage.getByTestId("library-bw-squat").locator("[data-exercise-demo] figcaption").innerText();
  const playControls = await reducedPage.getByTestId("library-bw-squat").getByRole("button", { name: /播放|上一阶段|下一阶段/ }).count();
  record("MOT", "动作库讲解是固定图", reducedCaption.includes("固定讲解图") && !reducedCaption.includes("发力态") && playControls === 0, reducedCaption);
  await reducedContext.close();

  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: /周.*推/ }).first().click();
  await page.getByTestId("start-workout").click();
  await page.waitForURL("**/train");
  await page.waitForTimeout(1300);
  const timerText = await page.locator("p.font-heading").innerText();
  record("T4time", "总计时大于0", timerText !== "00:00", timerText);
  const weight = page.getByLabel(/第 1 组重量/).first();
  if (await weight.count()) await weight.fill("10");
  const reps = page.getByLabel(/第 1 组实际次数/).first();
  if (await reps.count()) await reps.fill("9");
  await page.getByText("替换动作").first().click();
  const trainPicker = page.getByTestId("train-picker-0");
  await trainPicker.getByRole("textbox", { name: "搜索" }).fill("卧推");
  const trainPickerText = await trainPicker.innerText();
  record("PICK", "跟练替换可搜索", trainPickerText.includes("卧推"), trainPickerText.split("\n").slice(0, 4).join(" / "));
  await page.getByRole("checkbox", { name: /第 1 组/ }).first().check();
  await page.getByTestId("rest-banner").waitFor();
  await page.screenshot({ path: path.join(outDir, "08-workout-rest.png") });
  await page.getByRole("button", { name: "完成本次训练" }).click();
  await page.locator("#finish-notes").fill("【模拟验收】居家推日，不是用户真实训练。");
  await page.getByRole("button", { name: "确认保存" }).click();
  await page.waitForURL("**/calendar**");
  await saveHistoryDate("2026-11-18", 32);

  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: "默认使用出差版" }).click();
  await page.getByRole("button", { name: /周.*拉/ }).first().click();
  const pullText = await page.locator("article > ol").innerText();
  const storedAfterPush = await page.evaluate(() => localStorage.getItem("henglian.v1"));
  record("T1keep", "切换后推日记录仍在", storedAfterPush.includes("2026-11-18") && storedAfterPush.includes("模拟验收"), "本地存档含 11-18 模拟推日");
  record("T1pull", "出差拉日为徒手", !pullText.includes("哑铃"), pullText.split("\n").slice(0, 2).join(" / "));
  await page.getByTestId("start-workout").click();
  await page.waitForURL("**/train");
  await page.getByRole("checkbox", { name: /第 1 组/ }).first().check();
  await page.getByRole("button", { name: "完成本次训练" }).click();
  await page.locator("#finish-notes").fill("【模拟验收】出差拉日，不是用户真实训练。");
  await page.getByRole("button", { name: "确认保存" }).click();
  await page.waitForURL("**/calendar**");
  await saveHistoryDate("2026-11-20", 28);

  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: "默认使用居家版" }).click();
  await page.getByRole("button", { name: /周.*腿/ }).first().click();
  await page.getByTestId("start-workout").click();
  await page.waitForURL("**/train");
  await page.getByRole("checkbox", { name: /第 1 组/ }).first().check();
  await page.getByRole("button", { name: "完成本次训练" }).click();
  await page.locator("#finish-notes").fill("【模拟验收】居家腿日，不是用户真实训练。");
  await page.getByRole("button", { name: "确认保存" }).click();
  await page.waitForURL("**/calendar**");
  await saveHistoryDate("2026-11-22", 36);

  async function quickSession(note) {
    await page.getByRole("link", { name: "今日" }).click();
    await page.getByTestId("focus-core").click();
    await page.getByTestId("start-workout").click();
    await page.waitForURL("**/train");
    await page.getByRole("checkbox", { name: /第 1 组/ }).first().check();
    await page.getByRole("button", { name: "完成本次训练" }).click();
    await page.locator("#finish-notes").fill(note);
    await page.getByRole("button", { name: "确认保存" }).click();
    await page.waitForURL("**/calendar**");
  }
  await quickSession("【模拟验收】同日甲，不是用户真实训练。");
  await saveHistoryDate("2026-11-02", 15);
  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: "默认使用出差版" }).click();
  await quickSession("【模拟验收】同日乙，不是用户真实训练。");
  await saveHistoryDate("2026-11-02", 45);
  await page.getByRole("link", { name: "今日" }).click();
  await page.getByRole("button", { name: "默认使用居家版" }).click();
  await quickSession("【模拟验收】上月，不是用户真实训练。");
  await saveHistoryDate("2026-10-15", 20);
  await page.getByRole("button", { name: "下个月" }).click();

  await page.setViewportSize({ width: 1440, height: 1000 });
  const overlayCount = await page.locator("[data-slot=dialog-overlay]").count();
  const gridBox = await page.getByTestId("month-grid").boundingBox();
  record("CAL", "1440整月无遮罩", overlayCount === 0 && gridBox && gridBox.y + gridBox.height <= 1000, `遮罩 ${overlayCount}，网格底 ${Math.round((gridBox?.y ?? 0) + (gridBox?.height ?? 0))}`);
  await page.screenshot({ path: path.join(outDir, "13-month-1440.png") });
  await page.setViewportSize({ width: 1280, height: 800 });
  const smallBox = await page.getByTestId("month-grid").boundingBox();
  record("CAL", "1280整月在窗口内", Boolean(smallBox && smallBox.y >= 0 && smallBox.y + smallBox.height <= 800), `网格底 ${Math.round((smallBox?.y ?? 0) + (smallBox?.height ?? 0))}`);
  await page.screenshot({ path: path.join(outDir, "14-month-1280.png") });
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.getByTestId("day-2026-11-02").click();
  const sameDay = await page.getByTestId("day-panel").innerText();
  record("CAL", "同日两条都在", sameDay.includes("同日甲") && sameDay.includes("同日乙"), sameDay.split("\n").slice(0, 8).join(" / "));
  await page.getByRole("button", { name: "修改这条记录" }).first().click();
  await page.locator("#edit-notes").fill("这条不该保存");
  await page.getByRole("button", { name: "取消" }).click();
  const afterCancel = await page.getByTestId("day-panel").innerText();
  record("EDIT", "取消不保存", !afterCancel.includes("这条不该保存") && afterCancel.includes("同日甲"), "取消后备注仍是模拟验收");
  await page.getByRole("button", { name: "修改这条记录" }).first().click();
  await page.locator("#edit-minutes").fill("0");
  await page.getByRole("button", { name: "保存修改" }).click();
  const invalid = await page.getByTestId("day-panel").innerText();
  record("EDIT", "时长校验", invalid.includes("时长请在"), invalid.split("\n").slice(-4).join(" / "));
  await page.locator("#edit-minutes").fill("18");
  const historyPicker = page.getByTestId("history-picker");
  await historyPicker.getByRole("button", { name: "臀", exact: true }).click();
  await historyPicker.getByRole("textbox", { name: "搜索" }).fill("臀桥");
  await historyPicker.getByRole("button", { name: "加入", exact: true }).first().click();
  await page.screenshot({ path: path.join(outDir, "15-edit.png") });
  await page.getByRole("button", { name: "保存修改" }).click();
  await page.getByText("臀桥").waitFor();
  const statsBefore = await page.getByTestId("month-stats").innerText();
  await page.reload({ waitUntil: "networkidle" });
  await dismiss();
  await page.getByTestId("day-2026-11-02").click();
  const afterReload = await page.getByTestId("day-panel").innerText();
  const statsAfter = await page.getByTestId("month-stats").innerText();
  record("EDIT", "保存刷新统计仍在", afterReload.includes("臀桥") && statsAfter === statsBefore, `${statsAfter}`);
  await page.getByRole("button", { name: "上个月" }).click();
  await page.getByTestId("day-2026-10-15").click();
  await page.getByRole("button", { name: "删除" }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await page.getByText("这天没有记录").waitFor();
  const kept = await page.evaluate(() => localStorage.getItem("henglian.v1"));
  record("EDIT", "删除只影响一条", kept.includes("2026-11-18") && !kept.includes("上月"), "10-15 已删，11-18 还在");
  await page.getByRole("button", { name: "下个月" }).click();
  await page.screenshot({ path: path.join(outDir, "09-calendar.png") });
  await page.getByTestId("day-2026-11-20").click();
  await page.getByText("【模拟验收】出差拉日").waitFor();
  await page.screenshot({ path: path.join(outDir, "10-day-detail.png") });

  const beforeExport = JSON.parse(await page.evaluate(() => localStorage.getItem("henglian.v1")));
  await page.getByRole("link", { name: "我的" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出 JSON" }).click();
  const download = await downloadPromise;
  const exportPath = path.join(outDir, "simulated-export.json");
  await download.saveAs(exportPath);
  const exported = JSON.parse(await (await import("node:fs")).readFileSync(exportPath, "utf8"));
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await dismiss();
  await page.locator("#backup-file").setInputFiles(exportPath);
  await page.getByRole("button", { name: "用备份替换本机" }).click();
  await page.getByRole("button", { name: "确认替换" }).click();
  await page.getByText("已用备份替换").waitFor();
  const restored = JSON.parse(await page.evaluate(() => localStorage.getItem("henglian.v1")));
  const sortSessions = (list) => [...list].sort((a, b) => a.id.localeCompare(b.id));
  const canon = (value) => {
    if (Array.isArray(value)) return `[${value.map(canon).join(",")}]`;
    if (value && typeof value === "object") {
      return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canon(value[key])}`).join(",")}}`;
    }
    return JSON.stringify(value);
  };
  const left = canon(sortSessions(exported.sessions));
  const right = canon(sortSessions(restored.sessions));
  record("T6", "导出清空再导入逐字段", left === right, `导出 ${exported.sessions.length} 条，恢复 ${restored.sessions.length} 条，会话 JSON ${left === right ? "一致" : "不一致"}`);
  writeFileSync(path.join(outDir, "roundtrip-before.json"), JSON.stringify(sortSessions(beforeExport.sessions), null, 2));
  writeFileSync(path.join(outDir, "roundtrip-after.json"), JSON.stringify(sortSessions(restored.sessions), null, 2));

  await page.getByRole("button", { name: "深色" }).click();
  const dark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  record("T6theme", "深色主题", dark, dark ? "html.dark" : "未加上 dark");
  await page.screenshot({ path: path.join(outDir, "11-dark.png") });
  record("NET", "无外部图片", externalImages.length === 0, externalImages.slice(0, 5).join(" ") || "没有外部图片请求");
} catch (error) {
  record("ERR", "脚本中断", false, error instanceof Error ? error.stack || error.message : String(error));
  await page.screenshot({ path: path.join(outDir, "failure.png"), fullPage: true }).catch(() => {});
} finally {
  writeFileSync(path.join(outDir, "image-log.json"), JSON.stringify(imageLog, null, 2));
  writeFileSync(path.join(outDir, "results.json"), JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((item) => !item.ok);
  console.log(JSON.stringify({ failed: failed.length, total: results.length }, null, 2));
  process.exit(failed.length ? 1 : 0);
}
