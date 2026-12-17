"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  getProfileCard,
  setFollow,
  setLeaderboardVisibility,
  type ProfileCard,
} from "@/modules/gamification/service";

const asStudent = () => assertAccess({ accountTypes: ["student"] });

export async function profileCardAction(userId: string): Promise<ProfileCard | null> {
  await asStudent();
  const id = z.guid().safeParse(userId);
  if (!id.success) return null;
  return getProfileCard(await createClient(), id.data);
}

export async function followAction(userId: string, follow: boolean): Promise<boolean> {
  const viewer = await asStudent();
  const id = z.guid().safeParse(userId);
  if (!id.success || id.data === viewer.userId) return false;
  const ok = await setFollow(await createClient(), viewer.userId, id.data, Boolean(follow));
  if (ok) refresh();
  return ok;
}

export async function leaderboardVisibilityAction(show: boolean): Promise<boolean> {
  const viewer = await asStudent();
  const ok = await setLeaderboardVisibility(await createClient(), viewer.userId, Boolean(show));
  if (ok) refresh();
  return ok;
}

export async function recruitmentVisibilityAction(show: boolean) {
  await asStudent();
  if (typeof show !== "boolean") return false;
  const { data, error } = await (await createClient()).rpc("recruitment_visibility", { p_visible: show });
  if (!error) refresh();
  return !error && data === show;
}
