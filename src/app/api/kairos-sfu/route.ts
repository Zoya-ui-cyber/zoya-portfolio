import { ask, overLimit } from "@/lib/kairos-usage";
import { sfu } from "@/lib/kairos-sfu";

// 共此刻派对模式：转发到 Cloudflare Realtime SFU（每人只上传一份画面，由 SFU 分发）。密钥只放在服务器环境变量里。
const LIMIT = 400;
const WINDOW = 10 * 60_000;
const hits = new Map<string, { n: number; end: number }>();

export async function POST(request: Request) {
  const json = (body: unknown, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

  const id = process.env.KAIROS_SFU_ID?.trim();
  const secret = process.env.KAIROS_SFU_TOKEN?.trim();
  if (!id || !secret) return json({ error: "off" }, 503);

  const origin = request.headers.get("origin");
  let sameOrigin = false;
  try {
    sameOrigin = !!origin && new URL(origin).host === request.headers.get("host");
  } catch {}
  if (!sameOrigin) return json({ error: "forbidden" }, 403);

  if (process.env.KAIROS_ACCOUNT_URL && !(await ask("kairos_can_online", request.headers.get("authorization")))) return json({ error: "forbidden" }, 403);

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  const now = Date.now();
  if (hits.size > 2000) hits.clear();
  const hit = hits.get(ip);
  if (hit && hit.end > now) {
    if (++hit.n > LIMIT) return json({ error: "slow down" }, 429);
  } else hits.set(ip, { n: 1, end: now + WINDOW });

  let b: { op?: unknown; sid?: unknown; body?: unknown };
  try {
    const text = await request.text();
    if (text.length > 150_000) return json({ error: "too big" }, 413);
    b = JSON.parse(text);
  } catch {
    return json({ error: "bad json" }, 400);
  }
  if ((b.op === "new" || b.op === "tracks") && (await overLimit())) return json({ error: "quota" }, 503);

  const [status, data] = await sfu(b.op, b.sid, b.body, id, secret);
  if (status >= 500) console.error("kairos-sfu", b.op, status);
  return json(data, status);
}
