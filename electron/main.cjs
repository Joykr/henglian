const { app, BrowserWindow, ipcMain, shell } = require("electron");
const ALLOWED_DEMO = [/^https:\/\/search\.bilibili\.com\//, /^https:\/\/musclewiki\.com\//, /^https:\/\/www\.musclewiki\.com\//];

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
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 43124;

function contentType(file) {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".json")) return "application/json";
  if (file.endsWith(".png")) return "image/png";
  if (file.endsWith(".svg")) return "image/svg+xml";
  if (file.endsWith(".woff2")) return "font/woff2";
  return "application/octet-stream";
}

function startStatic(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((request, response) => {
      const url = new URL(request.url || "/", "http://127.0.0.1");
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith("/")) pathname += "index.html";
      let file = path.normalize(path.join(root, pathname));
      if (!file.startsWith(root)) {
        response.writeHead(403);
        response.end();
        return;
      }
      const candidates = [file, `${file}.html`, path.join(file, "index.html")];
      const found = candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
      const target = found || path.join(root, "index.html");
      fs.readFile(target, (error, data) => {
        if (error) {
          response.writeHead(404);
          response.end("未找到页面");
          return;
        }
        response.writeHead(200, { "Content-Type": contentType(target) });
        response.end(data);
      });
    });
    server.listen(PORT, "127.0.0.1", () => resolve(server));
    server.on("error", reject);
  });
}

async function loadTarget() {
  if (process.env.HENGLIAN_URL) return process.env.HENGLIAN_URL;
  const out = path.join(__dirname, "..", "out");
  if (fs.existsSync(path.join(out, "index.html"))) {
    await startStatic(out);
    return `http://127.0.0.1:${PORT}/`;
  }
  return "http://127.0.0.1:43123/";
}

app.whenReady().then(async () => {
  const target = await loadTarget();
  const window = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: "衡练",
    backgroundColor: "#f3efe6",
    webPreferences: {
      preload: require("path").join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  await window.loadURL(target);
});

app.on("window-all-closed", () => {
  app.quit();
});
