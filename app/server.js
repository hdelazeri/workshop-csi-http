const http = require("http");
const fs = require("fs");

const STATE_FILE = process.env.STATE_FILE || "/state/app.scenario";
const FRONT = process.env.FRONT_ORIGIN || "https://app.frontlab.test";
const ALLOWED_ORIGINS = new Set([FRONT]);

const scenario = () => {
  try {
    return fs.readFileSync(STATE_FILE, "utf8").trim().split(" ")[0] || "ok";
  } catch {
    return "ok";
  }
};

const server = http.createServer((req, res) => {
  const S = scenario();
  const url = new URL(req.url, "http://x");
  const origin = req.headers.origin;
  const json = (code, body) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };

  if (S === "wildcard-creds") {
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else if (S !== "no-cors") {
    res.setHeader("Vary", "Origin");

    if (ALLOWED_ORIGINS.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
  }

  if (req.method === "OPTIONS") {
    console.log(
      `OPTIONS ${url.pathname} origin=${origin || "-"} scenario=${S}`,
    );

    if (S === "no-cors") {
      res.writeHead(403);
      return res.end();
    }

    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    res.setHeader("Access-Control-Max-Age", "5");
    res.writeHead(204);

    return res.end();
  }

  if (url.pathname === "/healthz") return json(200, { ok: true, server: "edge" });

  if (url.pathname === "/login") {
    const attrs =
      S === "samesite-strict"
        ? "SameSite=Strict; Secure; HttpOnly; Path=/"
        : "SameSite=None; Secure; HttpOnly; Path=/";

    res.writeHead(302, {
      "Set-Cookie": `session=s3cr3t; ${attrs}`,
      Location: FRONT + "/",
    });

    return res.end();
  }

  if (url.pathname === "/api/data") {
    const hasSession = /(^|;\s*)session=/.test(req.headers.cookie || "");

    console.log(
      `${req.method} /api/data cookie=${hasSession} origin=${origin || "-"} scenario=${S}`,
    );

    return hasSession
      ? json(200, { ok: true, scenario: S, at: new Date().toISOString() })
      : json(401, { ok: false, error: "sem cookie de sessao", scenario: S });
  }

  json(404, { error: "not found" });
});

server.listen(3000, "0.0.0.0", () => console.log("api: ouvindo na porta 3000"));
