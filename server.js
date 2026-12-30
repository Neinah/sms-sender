const http = require("http");
const fs = require("fs");

// Values come from Render's Environment settings (.trim() removes stray spaces)
const BASE = (process.env.INFOBIP_BASE_URL || "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
const KEY = (process.env.INFOBIP_API_KEY || "").trim().replace(/^App\s+/i, "");
const SENDER = (process.env.SENDER_ID || "").trim();
const PASSWORD = (process.env.TEAM_PASSWORD || "").trim();

if (!BASE || !KEY || !SENDER || !PASSWORD) {
  console.error("A setting is missing in Render's Environment. Check all four names.");
}

http.createServer((req, res) => {
  if (req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end(fs.readFileSync("index.html"));
  }

  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    try {
      const { password, phone, text } = JSON.parse(body);

      if (password !== PASSWORD) {
        res.writeHead(401);
        return res.end("Wrong password");
      }

      const r = await fetch(`https://${BASE}/sms/3/messages`, {
        method: "POST",
        headers: {
          Authorization: "App " + KEY,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              sender: SENDER,
              destinations: [{ to: phone }],
              content: { text },
            },
          ],
        }),
      });

      const result = await r.text();
      console.log(r.status, result);
      res.writeHead(r.status);
      res.end(result);
    } catch (err) {
      console.error(err);
      res.writeHead(500);
      res.end("Server error. Check the Render logs.");
    }
  });
}).listen(process.env.PORT || 3000);
