import type { NextConfig } from "next";

const day = 60 * 60 * 24;
// 图片文件名不带哈希，所以不用 immutable：缓存 1 天，过期后后台静默更新 7 天。
const imageCache = `public, max-age=${day}, stale-while-revalidate=${day * 7}`;

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/little-table",
        destination: "/little-table/index.html",
        permanent: false,
      },
      {
        source: "/kairos",
        destination: "/kairos/index.html",
        permanent: false,
      },
      {
        source: "/squishy",
        destination: "/squishy/index.html",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      // 全站安全头（原来放在 public/little-table/_headers，Vercel 不识别）
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=()" },
        ],
      },
      // 共此刻 Demo 需要摄像头（必须排在全站规则之后）
      {
        source: "/kairos/:path*",
        headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(self)" }],
      },
      // 小饭桌：配置与 Service Worker 必须保持最新
      {
        source: "/little-table/config.js",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/little-table/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      {
        source: "/little-table/index.html",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      // 大图与字体：加缓存，重复访问更快
      { source: "/projects/:path*", headers: [{ key: "Cache-Control", value: imageCache }] },
      { source: "/profile/:path*", headers: [{ key: "Cache-Control", value: imageCache }] },
      { source: "/little-table/assets/:path*", headers: [{ key: "Cache-Control", value: imageCache }] },
      { source: "/house/concept.png", headers: [{ key: "Cache-Control", value: imageCache }] },
      { source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: `public, max-age=${day * 30}` }] },
    ];
  },
};

export default nextConfig;
