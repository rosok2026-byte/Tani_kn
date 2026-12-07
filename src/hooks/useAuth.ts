"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getToken, getUser } from "@/lib/api";

export function useAuth() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const token = getToken();
    const u = getUser();

    if (!token) {
      // Belum login → redirect ke halaman login
      router.replace("/login");
      return;
    }

    setUser(u);
    setReady(true);
  }, [router]);

  return { ready, user };
}
