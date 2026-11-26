import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { NotificationCategory } from "./categories";

type Client = SupabaseClient<Database>;

export type InboxItem = {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  read: boolean;
};

export async function getInbox(supabase: Client, userId: string, limit = 50): Promise<{ items: InboxItem[]; unread: number }> {
  const [{ data }, { count }] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, category, title, body, link, created_at, read_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
  ]);
  return {
    unread: count ?? 0,
    items: (data ?? []).map((n) => ({
      id: n.id,
      category: n.category as NotificationCategory,
      title: n.title,
      body: n.body,
      link: n.link,
      createdAt: n.created_at,
      read: n.read_at !== null,
    })),
  };
}

export async function markRead(supabase: Client, userId: string, ids: string[] | "all") {
  let q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  if (ids !== "all") q = q.in("id", ids);
  const { error } = await q;
  return !error;
}

export type Preference = { category: NotificationCategory; inApp: boolean; email: boolean };

export async function getPreferences(supabase: Client, userId: string): Promise<Map<string, Preference>> {
  const { data } = await supabase.from("notification_preferences").select("category, in_app, email").eq("user_id", userId);
  return new Map((data ?? []).map((p) => [p.category, { category: p.category as NotificationCategory, inApp: p.in_app, email: p.email }]));
}

export async function setPreference(supabase: Client, userId: string, pref: Preference) {
  const { error } = await supabase
    .from("notification_preferences")
    .upsert({ user_id: userId, category: pref.category, in_app: pref.inApp, email: pref.email }, { onConflict: "user_id,category" });
  return !error;
}
