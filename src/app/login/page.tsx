"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sprout, Eye, EyeOff, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { USE_SUPABASE, clearToken, syncSupabaseSession } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("owner@agropos.id");
  const [password, setPassword] = useState("admin123");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Cek sesi valid sebelum redirect ke dashboard (mencegah loop redirect)
  useEffect(() => {
    let active = true;

    async function checkExistingSession() {
      if (!USE_SUPABASE) {
        const token = localStorage.getItem("agropos_token");
        if (token && active) {
          router.replace("/dashboard");
        }
        return;
      }

      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        clearToken();
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;

      if (user) {
        syncSupabaseSession({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
          user,
        });
        router.replace("/dashboard");
      } else {
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        clearToken();
      }
    }

    checkExistingSession();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email || !password) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }
    setLoading(true);

    try {
      if (!USE_SUPABASE) {
        const { login } = await import("@/lib/api");
        await login(email.trim(), password);
        router.replace("/dashboard");
        return;
      }

      // Login via Supabase SSR Browser Client agar cookie session tersimpan untuk middleware
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        // Pesan error lebih ramah
        if (authError.message.includes("Invalid login")) {
          setError("Email atau kata sandi salah.");
        } else {
          setError(authError.message);
        }
        return;
      }

      if (!data.session) {
        setError("Login gagal, coba lagi.");
        return;
      }

      syncSupabaseSession(data.session);

      // Navigasi penuh agar cookie baru langsung terbaca oleh middleware server
      window.location.assign("/dashboard");

    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 flex items-center justify-center p-4">
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-20 -right-20 w-96 h-96 bg-green-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-20 -left-20 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-green-400 to-emerald-600 rounded-3xl mb-5 shadow-lg">
            <Sprout className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-1">Tani_Kun</h1>
          <p className="text-gray-400">Sistem Kasir Toko Pertanian</p>
        </div>

        {/* Card */}
        <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-700/50 rounded-3xl p-8 shadow-2xl">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-white">Masuk ke Akun</h2>
            <p className="text-gray-400 text-sm mt-1">Gunakan akun yang diberikan admin toko</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="flex items-center gap-3 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Alamat Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className="w-full h-11 bg-gray-800 border border-gray-600 rounded-xl px-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full h-11 bg-gray-800 border border-gray-600 rounded-xl px-4 pr-11 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200"
                >
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Masuk...
                </>
              ) : "Masuk"}
            </button>
          </form>

        </div>

        <p className="text-center text-xs text-gray-600 mt-6">
          Tani_Kun v2.0 · Toko Pertanian · Asia/Jakarta
        </p>
      </div>
    </div>
  );
}
