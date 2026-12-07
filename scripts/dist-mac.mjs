import { spawn } from "node:child_process";
import fs from "node:fs";

if (process.platform !== "darwin") {
  console.error("当前系统不是 macOS，不能在这里生成或验证 .app / .dmg。");
  console.error("请把项目文件夹拷到 Mac 后，在终端执行：npm run dist:mac");
  process.exit(1);
}

const env = { ...process.env };
if (!env.NODE_EXTRA_CA_CERTS && fs.existsSync("/etc/ssl/cert.pem")) {
  env.NODE_EXTRA_CA_CERTS = "/etc/ssl/cert.pem";
}

// electron-builder / @electron/get 每次打包都会重新下载 SHASUMS256.txt 做校验，
// 默认从 GitHub Release 拉取，国内网络下经常卡住直到 10 分钟超时。
// 默认切到可达的 Electron 镜像（仍允许通过环境变量覆盖）。
if (!env.ELECTRON_MIRROR && !env.npm_config_electron_mirror && !env.NPM_CONFIG_ELECTRON_MIRROR) {
  env.ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/";
}

const pack = spawn("npx", ["electron-builder", "--mac", "dmg"], {
  stdio: "inherit",
  shell: true,
  env,
});
pack.on("exit", (packCode) => process.exit(packCode ?? 1));
