// Loopback-only Supabase fixture for navigation tests. No real accounts or writes.
import { createServer } from "node:http";
import { createHmac } from "node:crypto";

const id = "10000000-0000-4000-8000-000000000001";
const user = { id, email: "student@example.test", role: "authenticated", app_metadata: {}, user_metadata: {} };
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: id, email: user.email, exp, aal: "aal1" })].join(".");
  const signature = createHmac("sha256", "local-playwright-fixture").update(token).digest("base64url");
  return { user, access_token: token + "." + signature, refresh_token: "local", token_type: "bearer", expires_in: 3600, expires_at: exp };
}

createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  const route = url.pathname.split("/").at(-1);
  let body = "";
  for await (const chunk of request) body += chunk;
  let data = [];
  if (route === "token") data = session();
  if (route === "user") data = user;
  if (route === "profiles") data = [{ id, account_type: "student", display_name: "Test Student", timezone: "Asia/Kolkata", role_confirmed_at: "2026-01-01", show_on_leaderboards: true }];
  if (route === "student_profiles") data = [{ user_id: id, onboarded_at: "2026-01-01", career_prefs: {} }];
  if (route === "my_xp_summary") data = { xp: 42, level: 1, current_streak: 2, longest_streak: 5, today_xp: 2, badges: [] };
  // Exercise the directory's compatibility path that also reads the XP leaderboard.
  const peer = { user_id: "10000000-0000-4000-8000-000000000002", display_name: "Alex Example",
    rank: 2, xp: 15, level: 1, current_streak: 1, longest_streak: 3, is_me: false, following: false, badges: [] };
  if (route === "discover_students") {
    response.writeHead(404, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ code: "PGRST202", message: "Directory unavailable" }));
    return;
  }
  if (route === "public_profile_card") data = peer;
  if (route === "leaderboard") {
    const { p_board, p_metric } = JSON.parse(body);
    await new Promise(resolve => setTimeout(resolve, 1200));
    data = [{ user_id: id, display_name: p_board + " " + p_metric, rank: 1, xp: 42, level: 1, current_streak: 2, longest_streak: 5, is_me: true }, peer];
  }
  if (request.headers.accept?.includes("vnd.pgrst.object") && Array.isArray(data)) data = data[0] ?? null;
  response.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
  response.end(JSON.stringify(data));
}).listen(4318, "127.0.0.1");
