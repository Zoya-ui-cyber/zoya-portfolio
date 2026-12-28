import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const MAX_NAME_LENGTH = 40;
const MAX_MESSAGE_LENGTH = 500;
const LIST_LIMIT = 100;
// Supabase 连不上时（例如免费项目被暂停）最多等 5 秒，不让访客一直转圈。
const DB_TIMEOUT_MS = 5000;

function timedOut(error: { message?: string; name?: string } | null) {
  return !!error && /abort|timeout/i.test(`${error.name ?? ""} ${error.message ?? ""}`);
}

// 简易限流：同一 IP 10 分钟内最多留言 3 次。
// 内存实现，在 Vercel 多实例下是"尽力而为"，用来挡住最常见的刷屏即可。
const WINDOW_MS = 10 * 60 * 1000;
const MAX_POSTS_PER_WINDOW = 3;
const recentPosts = new Map<string, number[]>();

function isRateLimited(ip: string) {
  const now = Date.now();
  const hits = (recentPosts.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_POSTS_PER_WINDOW) {
    recentPosts.set(ip, hits);
    return true;
  }
  hits.push(now);
  recentPosts.set(ip, hits);
  if (recentPosts.size > 5000) {
    for (const [key, times] of recentPosts) {
      if (times.every((t) => now - t >= WINDOW_MS)) recentPosts.delete(key);
    }
  }
  return false;
}

function clientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function cleanText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function GET() {
  const { data, error } = await supabase
    .from("guestbook")
    .select("id, name, message, created_at")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT)
    .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));

  if (error) {
    console.error("Guestbook GET error:", error);

    return NextResponse.json(
      { error: timedOut(error) ? "留言板暂时连不上，请稍后再试" : "无法读取留言" },
      { status: timedOut(error) ? 503 : 500 }
    );
  }

  return NextResponse.json({ notes: data ?? [] });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // 蜜罐：真人看不到这个隐藏字段，机器人会填写。假装成功但不入库。
    if (cleanText(body?.website)) {
      return NextResponse.json({ note: null }, { status: 201 });
    }

    if (isRateLimited(clientIp(request))) {
      return NextResponse.json(
        { error: "留言太频繁了，请稍后再试" },
        { status: 429 }
      );
    }

    const name = cleanText(body?.name);
    const message = cleanText(body?.message);

    if (!name || !message) {
      return NextResponse.json(
        { error: "姓名和留言不能为空" },
        { status: 400 }
      );
    }

    if (name.length > MAX_NAME_LENGTH) {
      return NextResponse.json(
        { error: `姓名不能超过 ${MAX_NAME_LENGTH} 个字符` },
        { status: 400 }
      );
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `留言不能超过 ${MAX_MESSAGE_LENGTH} 个字符` },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("guestbook")
      .insert({
        name,
        message,
        status: "published",
      })
      .select("id, name, message, created_at")
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .single();

    if (error) {
      console.error("Guestbook POST error:", error);

      return NextResponse.json(
        { error: "留言保存失败" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { note: data },
      { status: 201 }
    );
  } catch (error) {
    console.error("Guestbook request error:", error);

    return NextResponse.json(
      { error: "请求格式错误" },
      { status: 400 }
    );
  }
}
