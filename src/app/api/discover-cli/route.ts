import { NextRequest, NextResponse } from "next/server";
import { detectAllCliAgents } from "@/lib/cli-agents";

export async function GET(request: NextRequest) {
  try {
    const refresh = request.nextUrl.searchParams.get("refresh") === "1";
    const agents = await detectAllCliAgents({ bypassCache: refresh });
    return NextResponse.json({
      agents,
      scannedAt: Date.now(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to scan CLI agents";
    return NextResponse.json({ agents: [], error: message }, { status: 500 });
  }
}
