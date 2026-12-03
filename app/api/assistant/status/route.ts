import { NextResponse } from "next/server";
import { COZE_STORE_AGENT_URL, DEFAULT_COZE_BOT_ID } from "@/lib/coze";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.COZE_API_TOKEN?.trim()),
    botId: process.env.COZE_BOT_ID?.trim() || DEFAULT_COZE_BOT_ID,
    storeUrl: COZE_STORE_AGENT_URL,
  });
}
