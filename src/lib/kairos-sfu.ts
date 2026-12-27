// 共此刻派对模式：把浏览器的请求转给 Cloudflare Realtime SFU。密钥只在服务器，这里只放行固定的几种操作和字段。
const BASE = "https://rtc.live.cloudflare.com/v1/apps/";
const SID = /^[0-9a-zA-Z_-]{8,80}$/;
const NAME = /^[\w-]{1,64}$/;
const RID = /^[a-z0-9]{1,4}$/;

const OPS: Record<string, [string, string]> = {
  new: ["POST", "sessions/new"],
  tracks: ["POST", "tracks/new"],
  renegotiate: ["PUT", "renegotiate"],
  close: ["PUT", "tracks/close"],
  update: ["PUT", "tracks/update"],
};

type Any = Record<string, unknown>;
const str = (v: unknown, re: RegExp) => (typeof v === "string" && re.test(v) ? v : undefined);

function desc(d: unknown) {
  if (!d || typeof d !== "object") return undefined;
  const { type, sdp } = d as Any;
  if ((type !== "offer" && type !== "answer") || typeof sdp !== "string" || sdp.length > 60000) throw new Error("bad sdp");
  return { type, sdp };
}

function sim(s: unknown) {
  if (!s || typeof s !== "object") return undefined;
  const o = s as Any, order = (v: unknown) => (v === "asciibetical" || v === "none" ? v : undefined);
  return { preferredRid: str(o.preferredRid, RID), priorityOrdering: order(o.priorityOrdering), ridNotAvailable: order(o.ridNotAvailable) };
}

function track(t: unknown) {
  if (!t || typeof t !== "object") throw new Error("bad track");
  const o = t as Any;
  const out: Any = {
    location: o.location === "local" || o.location === "remote" ? o.location : undefined,
    mid: str(o.mid, /^\d{1,4}$/),
    trackName: str(o.trackName, NAME),
    sessionId: str(o.sessionId, SID),
    simulcast: sim(o.simulcast),
  };
  Object.keys(out).forEach((k) => out[k] === undefined && delete out[k]);
  return out;
}

/** 返回 [状态码, 内容] */
export async function sfu(op: unknown, sid: unknown, body: unknown, id: string, secret: string): Promise<[number, unknown]> {
  const o = typeof op === "string" ? OPS[op] : undefined;
  if (!o) return [400, { error: "bad op" }];
  let url = BASE + encodeURIComponent(id) + "/";
  if (op === "new") url += o[1];
  else {
    const s = str(sid, SID);
    if (!s) return [400, { error: "bad session" }];
    url += "sessions/" + s + "/" + o[1];
  }
  let payload: Any | undefined;
  try {
    if (op !== "new") {
      const b = (body && typeof body === "object" ? body : {}) as Any;
      payload = {};
      const d = desc(b.sessionDescription);
      if (d) payload.sessionDescription = d;
      if (Array.isArray(b.tracks)) {
        if (b.tracks.length > 32) return [400, { error: "too many" }];
        payload.tracks = b.tracks.map(track);
      }
      if (op === "close") payload.force = b.force === true;
    }
  } catch {
    return [400, { error: "bad body" }];
  }
  try {
    const r = await fetch(url, {
      method: o[0],
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const text = await r.text();
    let data: unknown = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: "upstream" };
    }
    return [r.status, data];
  } catch {
    return [502, { error: "upstream" }];
  }
}
