import { z } from "zod";
import { desktopExam, digest, secret } from "@/modules/events/desktop";

const requestSchema = z.object({
  op: z.enum(["redeem", "start", "save", "submit"]),
  token: z.string().regex(/^[a-f0-9]{48}$/),
  answers: z.record(z.guid(), z.string().regex(/^[0-5]$/)).optional(),
  revision: z.number().int().positive().max(2147483647).optional(),
});

export async function POST(req: Request) {
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid assessment request." }, { status: 400 });
  const { op, token, answers, revision } = parsed.data;
  if ((op === "save" || op === "submit") && (!answers || !revision))
    return Response.json({ error: "Missing answers." }, { status: 400 });
  const session = op === "redeem" ? secret() : null;
  const result = await desktopExam(op, token, session ? { session: digest(session) } : { answers, revision });
  if (result.error) return Response.json({ error: result.error }, { status: 409 });
  return Response.json(session ? { ...result, session } : result, { headers: { "Cache-Control": "no-store" } });
}
