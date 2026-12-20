import "server-only";
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  type WASocket,
} from "@whiskeysockets/baileys";
import QRCode from "qrcode";
import pino from "pino";
import path from "node:path";
import { mkdir } from "node:fs/promises";

export type WhatsAppStatus = {
  sessionId: string;
  status: "disconnected" | "connecting" | "qr" | "pairing" | "connected" | "logged_out" | "error";
  qrDataUrl: string | null;
  pairingCode: string | null;
  phone: string | null;
  error: string | null;
  updatedAt: string;
};

type RuntimeSession = {
  state: WhatsAppStatus;
  socket?: WASocket;
  saveCreds?: () => Promise<void>;
  restartTimer?: ReturnType<typeof setTimeout>;
  pairingRequested?: boolean;
  ready?: Promise<void>;
  registered?: boolean;
};

const root = process.cwd();
const globalStore = globalThis as typeof globalThis & {
  __maturadorWhatsApp?: Map<string, RuntimeSession>;
};
const sessions = globalStore.__maturadorWhatsApp ??= new Map<string, RuntimeSession>();
const logger = pino({ level: "silent" });

function validId(id: string) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error("ID de sessão inválido.");
  return id;
}

function update(runtime: RuntimeSession, patch: Partial<WhatsAppStatus>) {
  runtime.state = { ...runtime.state, ...patch, updatedAt: new Date().toISOString() };
}

function getRuntime(id: string) {
  validId(id);
  let runtime = sessions.get(id);
  if (!runtime) {
    runtime = {
      state: {
        sessionId: id, status: "disconnected", qrDataUrl: null,
        pairingCode: null, phone: null, error: null, updatedAt: new Date().toISOString(),
      },
    };
    sessions.set(id, runtime);
  }
  return runtime;
}

async function startSocket(id: string, phone?: string) {
  const runtime = getRuntime(id);
  if (runtime.socket) {
    runtime.socket.end(undefined);
    runtime.socket = undefined;
  }
  if (runtime.restartTimer) clearTimeout(runtime.restartTimer);
  update(runtime, { status: "connecting", qrDataUrl: null, pairingCode: null, error: null, phone: phone ?? runtime.state.phone });
  const authDir = path.join(root, ".sessions", id);
  await mkdir(authDir, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  runtime.saveCreds = saveCreds;
  runtime.registered = state.creds.registered;
  let markReady!: () => void;
  runtime.ready = new Promise<void>((resolve) => { markReady = resolve; });
  const socket = makeWASocket({
    auth: state,
    logger,
    markOnlineOnConnect: false,
    syncFullHistory: false,
    generateHighQualityLinkPreview: false,
  });
  runtime.socket = socket;
  socket.ev.on("creds.update", saveCreds);
  socket.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (runtime.socket !== socket) return;
    if (connection === "connecting" || qr) markReady();
    if (qr) {
      try {
        const qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
        update(runtime, { status: "qr", qrDataUrl, pairingCode: null, error: null });
      } catch {
        update(runtime, { status: "error", error: "Não foi possível gerar o QR Code." });
      }
    }
    if (connection === "connecting" && runtime.state.status !== "qr") {
      update(runtime, { status: "connecting", error: null });
    }
    if (connection === "open") {
      update(runtime, { status: "connected", qrDataUrl: null, pairingCode: null, error: null });
    }
    if (connection === "close") {
      const statusCode = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      update(runtime, {
        status: loggedOut ? "logged_out" : "disconnected",
        qrDataUrl: null,
        pairingCode: null,
        error: loggedOut ? "A sessão foi encerrada pelo WhatsApp. Remova a sessão e faça um novo vínculo." : null,
      });
      if (statusCode === DisconnectReason.restartRequired) {
        runtime.restartTimer = setTimeout(() => {
          if (runtime.socket === socket) void startSocket(id);
        }, 500);
      }
    }
  });
  return runtime;
}

export async function connectWhatsApp(id: string) {
  const runtime = await startSocket(id);
  return runtime.state;
}

export async function pairWhatsApp(id: string, rawPhone: string) {
  const phone = rawPhone.replace(/\D/g, "");
  if (!/^\d{10,15}$/.test(phone)) throw new Error("Informe o telefone com DDI e DDD, somente números.");
  const runtime = await startSocket(id, phone);
  const socket = runtime.socket;
  if (!socket) throw new Error("Não foi possível iniciar a conexão.");
  await runtime.ready;
  if (runtime.registered) throw new Error("Esta sessão já está vinculada. Desconecte-a ou remova os dados locais antes de solicitar outro código.");
  update(runtime, { status: "pairing" });
  try {
    const code = await socket.requestPairingCode(phone);
    if (runtime.socket === socket) update(runtime, { status: "pairing", pairingCode: code, qrDataUrl: null });
  } catch (error) {
    update(runtime, { status: "error", error: error instanceof Error ? error.message : "Falha ao solicitar código de pareamento." });
    throw error;
  }
  return runtime.state;
}

export async function disconnectWhatsApp(id: string) {
  const runtime = getRuntime(id);
  if (runtime.restartTimer) clearTimeout(runtime.restartTimer);
  runtime.socket?.end(undefined);
  runtime.socket = undefined;
  update(runtime, { status: "disconnected", qrDataUrl: null, pairingCode: null, error: null });
  return runtime.state;
}

export function getWhatsAppStatus(id: string) {
  return getRuntime(id).state;
}
