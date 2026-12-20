import { NextRequest, NextResponse } from "next/server";
import { connectWhatsApp, disconnectWhatsApp, getWhatsAppStatus, pairWhatsApp } from "@/lib/whatsapp/manager";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ sessionId: string }> };

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Erro interno na integração WhatsApp.";
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET(_request: NextRequest, context: Context) {
  try {
    const { sessionId } = await context.params;
    return NextResponse.json(getWhatsAppStatus(sessionId));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest, context: Context) {
  try {
    const { sessionId } = await context.params;
    const body = await request.json().catch(() => ({}));
    if (body.action === "connect") {
      return NextResponse.json(await connectWhatsApp(sessionId));
    }
    if (body.action === "pair") {
      return NextResponse.json(await pairWhatsApp(sessionId, String(body.phone ?? "")));
    }
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  try {
    const { sessionId } = await context.params;
    return NextResponse.json(await disconnectWhatsApp(sessionId));
  } catch (error) {
    return errorResponse(error);
  }
}
