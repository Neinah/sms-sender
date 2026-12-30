const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const env = (k) => (process.env[k] || "").trim();
const BASE = env("INFOBIP_BASE_URL").replace(/^https?:\/\//, "").replace(/\/+$/, "");
const KEY = env("INFOBIP_API_KEY").replace(/^App\s+/i, "");
const SENDER = env("SENDER_ID"), PASSWORD = env("TEAM_PASSWORD");
if (!BASE || !KEY || !SENDER || !PASSWORD) console.error("A setting is missing in Render's Environment (need all 4).");

const MAX_PER_SEND = 2000, BATCH = 100;
const SECRET = crypto.createHash("sha256").update(PASSWORD + "|" + KEY).digest();
const sign = (s) => crypto.createHmac("sha256", SECRET).update(s).digest("hex");
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const makeToken = () => { const exp = Date.now() + 12 * 3600e3; return exp + "." + sign(String(exp)); };
const validToken = (t) => { const [exp, sig] = String(t || "").split("."); return !!sig && Number(exp) > Date.now() && safeEq(sig, sign(exp)); };
const tokenOf = (req) => ((req.headers.cookie || "").match(/(?:^|;\s*)sms_session=([^;]+)/) || [])[1];

function normalize(raw) {
  let d = String(raw).replace(/\D/g, "");
  if (d.length === 14 && d.startsWith("2340")) d = "234" + d.slice(4);
  else if (d.length === 11 && d[0] === "0") d = "234" + d.slice(1);
  else if (d.length === 10) d = "234" + d;
  return /^234[789]\d{9}$/.test(d) ? d : null;
}

const STATIC = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/globe.js": ["globe.js", "text/javascript"],
};
const fails = new Map();
setInterval(() => fails.clear(), 15 * 60 * 1000).unref();

const json = (res, code, obj, headers = {}) => {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers });
  res.end(JSON.stringify(obj));
};
const readBody = (req) => new Promise((ok, no) => {
  let b = "";
  req.on("data", (c) => { b += c; if (b.length > 1e6) { no(new Error("too big")); req.destroy(); } });
  req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch { ok({}); } });
  req.on("error", no);
});

http.createServer(async (req, res) => {
  try {
    const url = req.url.split("?")[0];
    const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
    if (req.method === "GET" && STATIC[url]) {
      const [file, type] = STATIC[url];
      res.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Cache-Control": "no-cache" });
      return res.end(fs.readFileSync(path.join(__dirname, file)));
    }
    if (req.method === "GET" && url === "/api/session") return json(res, validToken(tokenOf(req)) ? 200 : 401, {});
    if (req.method !== "POST") return json(res, 404, { message: "Not found" });

    if (url === "/api/login") {
      const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim();
      if ((fails.get(ip) || 0) >= 10) return json(res, 429, { message: "Too many attempts" });
      const { password } = await readBody(req);
      if (!safeEq(password || "", PASSWORD)) { fails.set(ip, (fails.get(ip) || 0) + 1); return json(res, 401, { message: "Wrong password" }); }
      return json(res, 200, {}, { "Set-Cookie": `sms_session=${makeToken()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${secure}` });
    }
    if (url === "/api/logout") return json(res, 200, {}, { "Set-Cookie": `sms_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}` });

    if (url === "/api/send") {
      if (!validToken(tokenOf(req))) return json(res, 401, { message: "Please sign in" });
      const { message, numbers } = await readBody(req);
      const text = String(message || "").trim();
      const list = [...new Set((Array.isArray(numbers) ? numbers : []).map(normalize).filter(Boolean))];
      if (!text || text.length > 1000) return json(res, 400, { message: "Message is empty or too long." });
      if (!list.length) return json(res, 400, { message: "No valid numbers." });
      if (list.length > MAX_PER_SEND) return json(res, 400, { message: `Send to at most ${MAX_PER_SEND} numbers at a time.` });

      let sent = 0, failed = 0, code = null;
      for (let i = 0; i < list.length; i += BATCH) {
        const batch = list.slice(i, i + BATCH);
        try {
          const r = await fetch(`https://${BASE}/sms/3/messages`, {
            method: "POST",
            headers: { Authorization: "App " + KEY, "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ messages: [{ sender: SENDER, destinations: batch.map((to) => ({ to })), content: { text } }] }),
          });
          const t = await r.text();
          if (r.ok) {
            let rejected = 0;
            try { rejected = (JSON.parse(t).messages || []).filter((m) => m.status && m.status.groupName === "REJECTED").length; } catch {}
            sent += batch.length - rejected; failed += rejected;
          } else {
            failed += batch.length; code = code || r.status;
            console.error("Infobip error", r.status, t.slice(0, 300));
            if (r.status === 401 || r.status === 403) { failed += list.length - i - batch.length; break; }
          }
        } catch (e) { failed += batch.length; code = code || "network"; console.error(e); }
      }
      console.log(`Send finished: ${sent} sent, ${failed} failed`);
      return json(res, 200, { sent, failed, code });
    }
    json(res, 404, { message: "Not found" });
  } catch (e) { console.error(e); json(res, 500, { message: "Server error" }); }
}).listen(process.env.PORT || 3000);
