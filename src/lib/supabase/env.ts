/**
 * 统一读取 Supabase 环境变量。注意：NEXT_PUBLIC_ 变量必须以完整名称静态引用，
 * Next.js 才能在构建时内联，因此不能写成 process.env[name]。
 */
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "缺少 Supabase 环境变量：请在本地 .env.local 或 Vercel 项目设置中配置 " +
        "NEXT_PUBLIC_SUPABASE_URL 与 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY。"
    );
  }

  return { url, key };
}
