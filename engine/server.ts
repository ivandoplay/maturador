import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { connectWhatsApp, disconnectWhatsApp, getWhatsAppStatus, pairWhatsApp } from "./whatsapp";

const host = "127.0.0.1";
const port = Number(process.env.MATURADOR_ENGINE_PORT ?? 3031);
const dataDir = path.resolve(process.cwd(), ".data");
const tokenPath = path.join(dataDir, "engine-token");

async function loadToken() {
  await mkdir(dataDir, { recursive: true });
  try { return (await readFile(tokenPath, "utf8")).trim(); }
  catch {
    const token = randomBytes(32).toString("hex");
    await writeFile(tokenPath, token, { encoding: "utf8", flag: "wx", mode: 0o600 }).catch(() => undefined);
    return (await readFile(tokenPath, "utf8")).trim();
  }
}
function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}
async function readBody(req: IncomingMessage) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  if (raw.length > 16_384) throw new Error("Corpo da requisição muito grande.");
  return raw ? JSON.parse(raw) as Record<string, unknown> : {};
}
async function main() {
  const token = await loadToken();
  const server = createServer(async (req, res) => {
    try {
      const supplied = req.headers.authorization?.replace(/^Bearer\s+/i, "") ?? "";
      const a = Buffer.from(supplied), b = Buffer.from(token);
      if (a.length !== b.length || !timingSafeEqual(a, b)) return send(res, 401, { error: "Não autorizado." });
      const url = new URL(req.url ?? "/", \`http://\${host}:\${port}\`);
      if (url.pathname === "/health" && req.method === "GET") return send(res, 200, { ok: true, service: "maturador-whatsapp-engine" });
      const match = url.pathname.match(/^\/sessions\/([a-zA-Z0-9_-]{1,80})$/);
      if (!match) return send(res, 404, { error: "Rota não encontrada." });
      const id = match[1];
      if (req.method === "GET") return send(res, 200, getWhatsAppStatus(id));
      if (req.method === "DELETE") return send(res, 200, await disconnectWhatsApp(id));
      if (req.method === "POST") {
        const payload = await readBody(req);
        if (payload.action === "connect") return send(res, 200, await connectWhatsApp(id));
        if (payload.action === "pair") return send(res, 200, await pairWhatsApp(id, String(payload.phone ?? "")));
        return send(res, 400, { error: "Ação inválida." });
      }
      return send(res, 405, { error: "Método não permitido." });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Erro interno no motor WhatsApp." });
    }
  });
  server.listen(port, host, () => console.log(\`Maturador OS Core ativo em http://\${host}:\${port}\`));
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => server.close(() => process.exit(0)));
}
void main();
