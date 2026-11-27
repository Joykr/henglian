// 一条命令启动开发服务器并预热全部路由，避免首次点击 tab 时按需编译造成的卡顿。
// 用法：npm run dev:smooth                 启动 + 预热
//       npm run dev:smooth -- --fresh     清掉 .next 后启动 + 预热
//       npm run dev:smooth -- --warm-only 给已经在跑的服务预热（不启动新服务）
// 可用 PORT=43124 指定端口。
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT || 43123);
const HOST = "127.0.0.1";
const ROUTES = ["/", "/plans", "/library", "/calendar", "/data", "/train"];
const warmOnly = process.argv.includes("--warm-only");
const fresh = process.argv.includes("--fresh");

function log(message) {
  console.log(`[dev:smooth] ${message}`);
}

function waitForPort(port, timeoutMs = 90000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    let timer = 0;
    const attempt = () => {
      const socket = net.connect({ host: HOST, port });
      const retry = () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`端口 ${port} 在 ${timeoutMs / 1000}s 内没有就绪`));
          return;
        }
        timer = setTimeout(attempt, 300);
      };
      socket.once("connect", () => {
        clearTimeout(timer);
        socket.destroy();
        resolve();
      });
      socket.once("error", retry);
      socket.setTimeout(1000, retry);
    };
    attempt();
  });
}

function requestRoute(route, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const req = http.get({ host: HOST, port: PORT, path: route, headers: { connection: "close" } }, (res) => {
      res.resume();
      res.on("end", () => resolve({ status: res.statusCode ?? 0, ms: Date.now() - started }));
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`预热 ${route} 超时`)));
    req.on("error", reject);
  });
}

async function warm() {
  for (const route of ROUTES) {
    const { status, ms } = await requestRoute(route);
    if (status >= 400) throw new Error(`预热 ${route} 返回 ${status}`);
    log(`${route.padEnd(10)} ${status}  ${ms}ms`);
  }
  log(`预热完成（${ROUTES.length} 个页面）。打开 http://192.168.3.43:${PORT} 后切换 tab 不会再触发按需编译。`);
}

async function main() {
  if (warmOnly) {
    await waitForPort(PORT, 5000);
    await warm();
    return;
  }

  if (fresh) {
    fs.rmSync(path.join(ROOT, ".next"), { recursive: true, force: true });
    log("已清空 .next 缓存");
  }

  const env = { ...process.env };
  if (env.NODE_OPTIONS?.includes("sandbox-center-runtime-kit")) {
    log("已忽略 WorkBuddy 注入的 NODE_OPTIONS");
    env.NODE_OPTIONS = "";
  }

  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const child = spawn(process.execPath, [nextBin, "dev", "-H", "0.0.0.0", "-p", String(PORT)], {
    cwd: ROOT,
    env,
    stdio: "inherit",
  });

  let stopping = false;
  const stop = (signal) => {
    if (stopping) return;
    stopping = true;
    child.kill(signal);
  };
  process.on("SIGINT", () => stop("SIGINT"));
  process.on("SIGTERM", () => stop("SIGTERM"));
  child.on("error", (error) => {
    console.error(`[dev:smooth] 启动失败: ${error.message}`);
    process.exitCode = 1;
  });
  child.on("close", (code, signal) => {
    process.exitCode = signal ? 0 : (code ?? 0);
  });

  try {
    await waitForPort(PORT);
    await warm();
  } catch (error) {
    log(`预热未成功（${error.message}），服务仍在运行，可以稍后执行 --warm-only 重试。`);
  }
}

main().catch((error) => {
  console.error(`[dev:smooth] 失败: ${error.message}`);
  process.exitCode = 1;
});
