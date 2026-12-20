import { NextRequest, NextResponse } from "next/server";
import { callWhatsAppEngine } from "@/lib/whatsapp/engine-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ sessionId: string }> };

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "Erro interno na integração WhatsApp.";
  return NextResponse.json({ error: message }, { status: 503, headers: { "Cache-Control": "no-store" } });
}
export async function GET(_request: NextRequest, context: Context) {
  try { return NextResponse.json(await callWhatsAppEngine((await context.params).sessionId, "GET"), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return failure(error); }
}
export async function POST(request: NextRequest, context: Context) {
  try {
    const payload = await request.json().catch(() => ({}));
    return NextResponse.json(await callWhatsAppEngine((await context.params).sessionId, "POST", payload));
  } catch (error) { return failure(error); }
}
export async function DELETE(_request: NextRequest, context: Context) {
  try { return NextResponse.json(await callWhatsAppEngine((await context.params).sessionId, "DELETE")); }
  catch (error) { return failure(error); }
}
