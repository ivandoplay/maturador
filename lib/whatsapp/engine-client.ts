import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function callWhatsAppEngine(sessionId: string, method: "GET" | "POST" | "DELETE", payload?: Record<string, unknown>) {
  const tokenPath = path.resolve(process.cwd(), ".data", "engine-token");
  let token: string;
  try { token = (await readFile(tokenPath, "utf8")).trim(); }
  catch { throw new Error("Motor WhatsApp desligado. Inicie o Maturador OS pelo iniciar.bat."); }
  const port = process.env.MATURADOR_ENGINE_PORT ?? "3031";
  let response: Response;
  try {
    response = await fetch(`http://127.0.0.1:${port}/sessions/${encodeURIComponent(sessionId)}`, {
      method, cache: "no-store", signal: AbortSignal.timeout(12000),
      headers: { Authorization: `Bearer ${token}`, ...(payload ? { "Content-Type": "application/json" } : {}) },
      body: payload ? JSON.stringify(payload) : undefined,
    });
  } catch {
    throw new Error("Não foi possível acessar o Maturador OS Core. Verifique se o motor está em execução.");
  }
  const data = await response.json().catch(() => ({ error: "Resposta inválida do motor WhatsApp." }));
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Falha no motor WhatsApp.");
  return data;
}
