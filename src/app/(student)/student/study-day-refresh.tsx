"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { utcToZonedLocal, zonedLocalToUtc } from "@/lib/time";

/** Refresh open study views at local midnight, including tabs asleep overnight. */
export function StudyDayRefresh({ today, tz }: { today: string; tz: string }) {
  const router = useRouter();
  useEffect(() => {
    const tomorrow = new Date(Date.parse(today) + 86_400_000).toISOString().slice(0, 10);
    const midnight = zonedLocalToUtc(tomorrow + "T00:00", tz);
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      clearTimeout(timer);
      if (utcToZonedLocal(new Date().toISOString(), tz).slice(0, 10) !== today) {
        router.refresh();
      } else {
        const delay = midnight ? Date.parse(midnight) - Date.now() + 500 : 0;
        timer = setTimeout(check, delay > 0 ? delay : 60_000);
      }
    }
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, today, tz]);
  return null;
}
