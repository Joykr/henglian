import { spawn } from "node:child_process";

if (process.platform !== "darwin") {
  console.error("当前系统不是 macOS，不能在这里生成或验证 .app / .dmg。");
  console.error("请把项目文件夹拷到 Mac 后，在终端执行：npm run dist:mac");
  process.exit(1);
}

const build = spawn("npm", ["run", "build:desktop"], { stdio: "inherit", shell: true });
build.on("exit", (code) => {
  if (code !== 0) process.exit(code ?? 1);
  const pack = spawn("npx", ["electron-builder", "--mac", "dmg"], { stdio: "inherit", shell: true });
  pack.on("exit", (packCode) => process.exit(packCode ?? 1));
});
