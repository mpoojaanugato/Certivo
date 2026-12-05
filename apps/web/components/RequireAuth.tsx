"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { authEnabled } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, session } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && authEnabled && !session) {
      router.replace("/login");
    }
  }, [loading, session, router]);

  if (authEnabled && (loading || !session)) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading…
      </div>
    );
  }
  return <>{children}</>;
}
