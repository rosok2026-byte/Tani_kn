"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { USE_SUPABASE, clearToken, syncSupabaseSession } from "@/lib/api";

export function useAuth() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    let active = true;

    if (!USE_SUPABASE) {
      const token = localStorage.getItem("agropos_token");
      if (!token) {
        router.replace("/login");
        return;
      }

      const userRaw = localStorage.getItem("agropos_user");
      if (userRaw) {
        try {
          setUser(JSON.parse(userRaw));
        } catch {
          // ignore parse error
        }
      }

      setReady(true);
      return;
    }

    const supabase = createClient();

    async function initAuth() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;

      if (!session) {
        clearToken();
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        if (active) router.replace("/login");
        return;
      }

      const syncedUser = syncSupabaseSession(session);
      if (active) {
        setUser(syncedUser);
        setReady(true);
      }
    }

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return;
        if (event === "SIGNED_OUT") {
          clearToken();
          setUser(null);
          setReady(false);
          router.replace("/login");
          return;
        }
        if (session) {
          const syncedUser = syncSupabaseSession(session);
          setUser(syncedUser);
          setReady(true);
        }
      }
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  return { ready, user };
}
