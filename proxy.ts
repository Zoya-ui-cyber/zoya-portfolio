import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// 只有后台需要刷新登录会话；作品页、留言接口和小饭桌不再经过这里，访问更快。
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: ["/admin/:path*"],
};
