import { useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "./supabase";

/** Signed-in visitor's email, or null. `ready` turns true once we know. */
export function useSession(): { email: string | null; ready: boolean } {
  const [session, setSession] = useState<{ email: string | null; ready: boolean }>({ email: null, ready: !isSupabaseConfigured });
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void supabase.auth
      .getSession()
      .then(({ data }) => setSession({ email: data.session?.user?.email ?? null, ready: true }))
      .catch(() => setSession({ email: null, ready: true }));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession({ email: next?.user?.email ?? null, ready: true }));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}
