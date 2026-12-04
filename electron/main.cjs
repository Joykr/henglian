const { app, BrowserWindow, Menu, ipcMain, shell } = require("electron");
const path = require("path");

const DEFAULT_URL = "https://henglian-he9y.vercel.app/";
const TARGET_URL = process.env.HENGLIAN_URL || DEFAULT_URL;
const ALLOWED_DEMO = [/^https:\/\/search\.bilibili\.com\//, /^https:\/\/musclewiki\.com\//, /^https:\/\/www\.musclewiki\.com\//];

let mainWindow = null;

function targetOrigin() {
  try {
    return new URL(TARGET_URL).origin;
  } catch {
    return "";
  }
}

ipcMain.handle("open-external", async (_event, url) => {
  if (typeof url !== "string") return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
  if (!ALLOWED_DEMO.some((rule) => rule.test(url))) return false;
  await shell.openExternal(url);
  return true;
});

function buildMenu() {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac
      ? [
          {
            label: "衡练",
            submenu: [
              { role: "about", label: "关于衡练" },
              { type: "separator" },
              { role: "hide", label: "隐藏衡练" },
              { role: "hideOthers", label: "隐藏其他" },
              { role: "unhide", label: "全部显示" },
              { type: "separator" },
              { role: "quit", label: "退出衡练" },
            ],
          },
        ]
      : []),
    {
      label: "编辑",
      submenu: [
        { role: "undo", label: "撤销" },
        { role: "redo", label: "重做" },
        { type: "separator" },
        { role: "cut", label: "剪切" },
        { role: "copy", label: "拷贝" },
        { role: "paste", label: "粘贴" },
        { role: "selectAll", label: "全选" },
      ],
    },
    {
      label: "视图",
      submenu: [
        { role: "reload", label: "重新加载" },
        { role: "forceReload", label: "强制重新加载" },
        { type: "separator" },
        { role: "resetZoom", label: "实际大小" },
        { role: "zoomIn", label: "放大" },
        { role: "zoomOut", label: "缩小" },
        { type: "separator" },
        { role: "togglefullscreen", label: "切换全屏" },
      ],
    },
    {
      label: "窗口",
      submenu: [
        { role: "minimize", label: "最小化" },
        { role: "close", label: "关闭" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function offlineFallbackHtml(url) {
  const safeUrl = JSON.stringify(url);
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>衡练 - 网络连接失败</title>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; background: #f3efe6; color: #2d3a33; display: grid; place-items: center; min-height: 100vh; }
    .card { text-align: center; background: #faf8f2; padding: 32px 36px; border-radius: 20px; box-shadow: 0 12px 30px rgba(45,58,51,0.08); max-width: 360px; }
    h1 { margin: 0 0 10px; font-size: 20px; }
    p { margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #5c6b62; }
    button { border: 0; border-radius: 999px; background: #3f7355; color: #faf8f2; padding: 10px 24px; font-size: 14px; font-weight: 600; cursor: pointer; }
    button:hover { background: #346046; }
  </style>
</head>
<body>
  <div class="card">
    <h1>暂时连不上衡练服务器</h1>
    <p>请检查网络连接后重试。</p>
    <button type="button" onclick="location.href=${safeUrl}">重新加载</button>
  </div>
</body>
</html>`;
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: "衡练",
    backgroundColor: "#f3efe6",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const allowedOrigin = targetOrigin();
  window.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        if (allowedOrigin && parsed.origin === allowedOrigin) {
          return { action: "allow" };
        }
        void shell.openExternal(url);
      }
    } catch {
      // ignore invalid URLs
    }
    return { action: "deny" };
  });

  window.webContents.on("did-fail-load", (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (validatedURL && validatedURL.startsWith("data:")) return;
    const html = offlineFallbackHtml(TARGET_URL);
    void window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  });

  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
  });

  mainWindow = window;
  void window.loadURL(TARGET_URL);
}

app.whenReady().then(() => {
  buildMenu();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.focus();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
