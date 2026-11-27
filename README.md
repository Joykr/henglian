# 衡练

出差没有器械、回家有哑铃，用同一本训练记录切换。可以在浏览器里用，也可以用 Electron 开成桌面窗口。

登录后训练数据保存在 Supabase 云端（以云端为准）。仍建议定期在「我的」页导出 JSON 作为额外备份。

这不是已经做好的 Mac App Store 安装包。`.app` / `.dmg` 必须在你自己的 Mac 上打包，本环境无法代为验证。

## 云端（Supabase）与部署（Vercel）

1. 复制 `.env.example` 为 `.env.local`，填入项目 URL 与 publishable key（secret key 只放服务端，不要提交到 Git）。
2. 在 Supabase SQL Editor 依次执行：
   - `supabase/migrations/001_app_states.sql`
   - `supabase/migrations/002_session_photos_storage.sql`（训练记录附图私有桶）
3. 建议在 Authentication → Providers → Email 里，开发阶段可关闭 **Confirm email**，否则注册后要先点邮箱链接。
4. Authentication → URL Configuration：
   - Site URL：`http://localhost:43123`
   - Redirect URLs 增加：`http://localhost:43123/auth/callback`、`http://127.0.0.1:43123/auth/callback`，以及日后的 Vercel 域名 `/auth/callback`
5. 开发阶段建议在 Authentication → Email 关闭 **Confirm email**，否则注册后要先点邮箱链接（链接过期会停在登录页）。
6. 本地：`npm install && npm run dev`，打开后先注册/登录。
7. Vercel：导入本仓库，环境变量填与 `.env.local` 相同的 `NEXT_PUBLIC_SUPABASE_*`（以及如需的 `SUPABASE_SECRET_KEY`），部署即可。

## 在 Mac 上用浏览器打开

1. 打开 [https://nodejs.org](https://nodejs.org)，安装 LTS。终端里执行 `node -v` 能看到版本号就可以。
2. 打开「终端」。
3. 输入 `cd `（cd 后面有一个空格），把项目文件夹拖进终端，按回车。
4. 配置好 `.env.local` 并执行过建表 SQL 后，依次执行：

```bash
npm install
npm run dev
```

5. 用 Safari 或 Chrome 打开 [http://127.0.0.1:43123](http://127.0.0.1:43123)，先登录。
6. 停掉时在终端按 `Control + C`。

### 改代码后自动刷新（热更新）

开发模式下保存文件，浏览器会自动更新，不用手动重启。项目已开启文件轮询监听，在没有文件事件推送的环境里也能捕获改动。

- 只改组件文字、样式时，页面局部更新，正在填的表单不会丢。
- 改 `next.config.ts`、`package.json` 或装了新依赖，需要按 `Control + C` 停掉后重新 `npm run dev`。
- 如果预览长时间还是旧内容（通常是旧的编译缓存或编辑器代理缓存），停掉服务后改用 `npm run dev:fresh`，它会清掉 `.next` 缓存再启动；浏览器里再强制刷新一次（Chrome `Command + Shift + R`）。
- 开发模式下 Next.js 不预取页面，第一次点某个 tab 会临时编译那个页面，感觉像卡顿。想启动后就不卡，用 `npm run dev:smooth`：它会启动服务并把 6 个页面全部请求一遍（等终端打印「预热完成」再操作）。旧缓存导致 chunk 对不上时加 `--fresh`：`npm run dev:smooth -- --fresh`。服务已在跑、只想预热时用 `npm run dev:smooth -- --warm-only`。
- 编辑器内置的 `localhost:43123` 预览可能是端口转发缓存；请用 `http://192.168.3.43:43123` 打开，或在 localhost 上强制刷新（Chrome `Command + Shift + R`）。

## 在 Mac 上打开桌面窗口

先让网页预览在另一个终端里跑着（上面的 `npm run dev`），然后新开一个终端，进入同一个项目文件夹，执行：

```bash
npm install
npm run desktop
```

会打开一个标题为「衡练」的窗口，内容就是本机的训练页面。窗口里的深色 / 浅色按钮和浏览器里是同一套界面。

如果没有先启动网页，桌面窗口会尝试打开 `http://127.0.0.1:43123`。请先运行 `npm run dev`。

## 在 Mac 上打包 .app / .dmg

必须在 macOS 上执行。Linux 或其他系统运行下面的命令会直接停止，并且不会生成安装包。

```bash
npm install
npm install --save-dev electron electron-builder
npm run dist:mac
```

成功后，安装包在项目里的 `dist/` 目录。把 `dmg` 打开，把「衡练」拖进「应用程序」文件夹。

打包前脚本会先做静态导出。这一步只在 Mac 上验证过才算数；如果这台电脑不是 Mac，就还没有验证过安装包。

## 部位专项和动作示范

今日页在一周安排之外有 8 个专项：练胸、练背、练肩、练臀、练腿、练手臂、练核心、全身燃脂。按钮上是各自的部位示意图，名称在悬停、键盘焦点和屏幕阅读器里。臀和腿是分开的。生成结果跟当前模式走：居家用哑铃，出差只用徒手。可以拖拽或用上下箭头调整顺序，从动作库增减，再保存成模板。

动作库的讲解是每个动作一张固定平面图：选出最容易看懂的那个姿势，标出地面、器械、主辅肌群和一句要领。它不播放，也不使用 Three.js。训练中的讲解仍是本机 Three.js 示意人体，说明在 `public/models/FIGURE.md`。静态肌肉图和已授权静止图仍留着。动作图放在 `public/exercises/`，离线可用。哪些图用了 wger 的 CC BY-SA 4.0，哪些来源因为许可不清而没有采用，写在 `public/exercises/ATTRIBUTION.md`。没有合适许可图的动作使用本项目绘制的线稿，并标明示意图、不是真人。

## 我的

- 「我的」页包含账号、训练偏好、训练概览。
- 登录后读写以云端 `app_states` 表为准。
- 备份与导入在「我的」页折叠区；导入前会检查文件是不是衡练备份。

## 给开发者

```bash
npm test
npm run lint
npm run build
```
