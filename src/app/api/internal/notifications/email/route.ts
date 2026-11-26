import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { processEmailQueue } from "@/modules/notifications/email";

/**
 * Sends queued notification emails. Call it on a schedule (e.g. every few
 * minutes) with:  Authorization: Bearer $CRON_SECRET
 * Disabled (404) unless CRON_SECRET is set.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new NextResponse(null, { status: 404 });
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new NextResponse(null, { status: 401 });
  return NextResponse.json(await processEmailQueue());
}
