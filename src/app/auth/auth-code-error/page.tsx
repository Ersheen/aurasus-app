"use client";

import Link from "next/link";
import { useEffect } from "react";
import { createClient } from "@/src/lib/supabase/client";

export default function AuthCodeError() {
  useEffect(() => {
    // Clean up any stale session so user can retry
    const supabase = createClient();
    supabase.auth.signOut().catch(() => {});
  }, []);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#131313]/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="glass-card w-full max-w-[420px] p-8 flex flex-col gap-5 onboarding-step shadow-2xl border border-error/40 rounded-2xl relative overflow-hidden mx-auto my-auto text-center">
        <div className="absolute inset-0 bg-gradient-to-br from-error/10 to-transparent pointer-events-none" />

        <div className="flex flex-col items-center gap-3 relative z-10">
          <span className="material-symbols-outlined text-error text-[48px]">gpp_bad</span>
          <h1 className="font-headline-xl text-2xl font-bold text-white uppercase tracking-tight">
            Sign-In Failed
          </h1>
          <p className="text-on-surface-variant text-sm leading-relaxed">
            We couldn&apos;t complete the sign-in process. The link may have expired or been used already.
          </p>
        </div>

        <div className="flex flex-col gap-2 relative z-10">
          <Link
            href="/"
            className="w-full py-3 font-bold flex items-center justify-center gap-2 rounded transition-all duration-200 cursor-pointer bg-[#bcff00] text-[#131313] hover:bg-[#d4ff2a] active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">refresh</span>
            Try Again
          </Link>
          <Link
            href="/feed"
            className="text-on-surface-variant text-xs font-label-mono uppercase tracking-wider hover:text-primary transition-colors"
          >
            Go to Feed
          </Link>
        </div>
      </div>
    </div>
  );
}
