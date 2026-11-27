import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.NEXT_OUTPUT === "export" ? "export" : undefined,
  images: { unoptimized: true },
  poweredByHeader: false,
  webpack: (config, { dev }) => {
    if (dev) {
      // 部分挂载目录 / 沙箱文件系统不发送 inotify 事件，保存文件后 Fast Refresh 不会触发。
      // 用轮询兜底，保证改动能被稳定捕获；短防抖避免一次保存触发多次重编译。
      config.watchOptions = {
        ...config.watchOptions,
        poll: 1000,
        aggregateTimeout: 200,
      };
    }
    return config;
  },
};

export default nextConfig;
