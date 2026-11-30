import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
const root = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile(path.join(root, ".env"));
} catch {}
const server = http.createServer(async (req, res) => {
  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  if (req.method === "POST" && req.url === "/api/coach") {
    try {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 100000)
          return send(413, { error: "Request too large" });
      }
      const {
        message,
        mode,
        topic,
        history = [],
        language,
        level,
      } = JSON.parse(raw);
      if (typeof message !== "string" || !message.trim())
        return send(400, { error: "Enter a message" });
      if (!process.env.GEMINI_API_KEY)
        return send(503, {
          error: "Add GEMINI_API_KEY to .env and restart the server.",
        });
      const instruction = `You are Rishabh, an English speaking coach. Level: ${level}. Explanation language: ${language}. Mode: ${mode}. Topic: ${topic}. Stay focused on English learning. Give concise natural spoken English, correct errors without inventing them, explain simply, then ask one practice question. For translation give one Hindi prompt at a time and correct the attempt. For shadowing give a short sentence and ask for repetition. For vocabulary give English and Hindi meanings, synonyms, word forms, examples and Hindi translation. For grammar cover affirmative, negative, interrogative and negative interrogative gradually. For roleplay stay in character then give feedback. Return JSON with keys reply (spoken response), correction (natural version or empty), explanation, mistake (short category or empty). Do not claim to assess pronunciation from text.`;
      const contents = [
        ...history
          .slice(-12)
          .filter(
            (x) =>
              ["user", "assistant"].includes(x.role) &&
              typeof x.content === "string",
          )
          .map((x) => ({
            role: x.role === "assistant" ? "model" : "user",
            parts: [{ text: x.content }],
          })),
        { role: "user", parts: [{ text: message }] },
      ];
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "x-goog-api-key": process.env.GEMINI_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: instruction }] },
            contents,
            generationConfig: { responseMimeType: "application/json" },
          }),
          signal: AbortSignal.timeout(60000),
        },
      );
      const d = await r.json();
      if (!r.ok)
        return send(502, {
          error: `Gemini HTTP ${r.status}: ${d.error?.message || "Request failed"}`,
        });
      const answer = d.candidates?.[0]?.content?.parts
        ?.filter((p) => !p.thought)
        .map((p) => p.text || "")
        .join("");
      if (!answer)
        return send(502, { error: "Gemini returned no answer. Try again." });
      return send(200, JSON.parse(answer));
    } catch (e) {
      const cause = e.cause;
      const codes = [
        cause?.code,
        ...(cause?.errors || []).map((x) => x.code),
      ].filter(Boolean);
      const detail = [...new Set(codes)].join(", ");
      console.error("Coach request failed:", e.name, e.message, detail);
      return send(500, {
        error: e.message + (detail ? " (" + detail + ")" : ""),
      });
    }
  }
  const files = {
    "/": "index.html",
    "/app.js": "app.js",
    "/style.css": "style.css",
  };
  const file = files[req.url];
  if (!file) {
    res.writeHead(404);
    return res.end("Not found");
  }
  res.writeHead(200, {
    "Content-Type":
      { html: "text/html", js: "text/javascript", css: "text/css" }[
        file.split(".").pop()
      ] + "; charset=utf-8",
  });
  res.end(fs.readFileSync(path.join(root, "public", file)));
});
server.listen(3000, "127.0.0.1", () =>
  console.log("Rishabh: http://localhost:3000"),
);
