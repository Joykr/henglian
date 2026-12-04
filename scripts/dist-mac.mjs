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

const pack = spawn("npx", ["electron-builder", "--mac", "dmg"], {
  stdio: "inherit",
  shell: true,
  env,
});
pack.on("exit", (packCode) => process.exit(packCode ?? 1));
