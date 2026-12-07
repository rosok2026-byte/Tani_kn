import { createBrowserClient } from "@supabase/ssr";

// Client-side Supabase client (browser)
// Tipe Database dikelola manual di types.ts untuk referensi;
// query layer menggunakan helper bertipe eksplisit agar tidak bergantung pada generic.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
