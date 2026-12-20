"use client";
import { useCallback, useEffect, useState } from "react";
import { Link2, LoaderCircle, Power, QrCode, RefreshCw } from "lucide-react";

type Status = {
  status: "disconnected" | "connecting" | "qr" | "pairing" | "connected" | "logged_out" | "error";
  qrDataUrl: string | null;
  pairingCode: string | null;
  error: string | null;
};

const labels: Record<Status["status"], string> = {
  disconnected: "Desconectada", connecting: "Conectando…", qr: "Aguardando leitura do QR",
  pairing: "Aguardando código no celular", connected: "Conectada",
  logged_out: "Sessão encerrada", error: "Erro na conexão",
};

export default function WhatsAppConnection({ sessionId, phone }: { sessionId: string; phone: string }) {
  const [state, setState] = useState<Status>({
    status: "disconnected", qrDataUrl: null, pairingCode: null, error: null,
  });
  const [pairPhone, setPairPhone] = useState(phone.replace(/\D/g, ""));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/whatsapp/${encodeURIComponent(sessionId)}`, { cache: "no-store" });
      if (response.ok && (response.headers.get("content-type") || "").includes("application/json")) setState(await response.json());
    } catch {
      // O painel continua utilizável mesmo se o serviço local estiver reiniciando.
    }
  }, [sessionId]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 2500);
    return () => clearInterval(timer);
  }, [refresh]);

  async function action(method: "POST" | "DELETE", actionName?: "connect" | "pair") {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/whatsapp/${encodeURIComponent(sessionId)}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify({ action: actionName, phone: pairPhone }) : undefined,
      });
      const contentType = response.headers.get("content-type") || "";\n      if (!contentType.includes("application/json")) throw new Error("O painel recebeu uma resposta inválida. Verifique se o Maturador OS Core está ligado.");\n      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível concluir a operação.");
      setState(result);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha na conexão.");
    } finally {
      setBusy(false);
      void refresh();
    }
  }

  const active = state.status === "connected";
  const loading = state.status === "connecting" || state.status === "pairing";

  return <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs font-semibold">
        <span className={`h-2 w-2 rounded-full ${active ? "bg-emerald-500" : loading ? "bg-amber-400" : "bg-slate-400"}`} />
        WhatsApp · {labels[state.status]}
      </div>
      <div className="flex flex-wrap gap-2">
        {!active && <button disabled={busy || loading} onClick={() => void action("POST", "connect")} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
          {busy || loading ? <LoaderCircle size={13} className="animate-spin"/> : <QrCode size={13}/>} Conectar por QR
        </button>}
        {active && <button disabled={busy} onClick={() => void action("DELETE")} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-50"><Power size={13}/> Desconectar</button>}
      </div>
    </div>
    {!active && <div className="mt-3 flex flex-col gap-2 sm:flex-row">
      <input value={pairPhone} onChange={e => setPairPhone(e.target.value)} placeholder="DDI + DDD + número" className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-400"/>
      <button disabled={busy || loading || pairPhone.replace(/\D/g, "").length < 10} onClick={() => void action("POST", "pair")} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 disabled:opacity-50"><Link2 size={13}/> Gerar código</button>
    </div>}
    {state.qrDataUrl && <div className="mt-3 flex flex-col items-center rounded-xl bg-white p-3">
      <img src={state.qrDataUrl} alt="QR Code para vincular dispositivo WhatsApp" width={240} height={240} className="h-60 w-60"/>
      <p className="mt-2 text-center text-xs text-slate-500">No WhatsApp: Aparelhos conectados → Conectar aparelho → escaneie este código.</p>
    </div>}
    {state.pairingCode && <div className="mt-3 rounded-xl bg-white p-4 text-center">
      <p className="text-xs text-slate-500">Digite este código no WhatsApp para vincular o aparelho</p>
      <p className="mt-2 font-mono text-2xl font-bold tracking-[0.25em] text-blue-700">{state.pairingCode}</p>
    </div>}
    {(state.error || message) && <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">{message || state.error}</p>}
    {state.status === "logged_out" && <button onClick={() => void action("POST", "connect")} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700"><RefreshCw size={13}/> Gerar novo QR</button>}
    <p className="mt-2 text-[10px] leading-relaxed text-slate-400">Conexão não oficial via Baileys. Use somente contas que você administra. As credenciais ficam em .sessions/ neste computador.</p>
  </div>;
}
