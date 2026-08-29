"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProfile } from "./AuthProvider";
import { clearStoredSeed } from "@/src/lib/identity";

const NAV_ITEMS = [
  { href: "/feed", label: "Feed", icon: "rss_feed" },
  { href: "/explore", label: "Explore", icon: "explore" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard" },
];

export default function TopBar() {
  const pathname = usePathname();
  const { profile, isGoogleLinked } = useProfile();

  const handleLogout = async () => {
    // clearStoredSeed(); // DO NOT CLEAR SEED so they can log back into their anon account
    const { createClient } = await import("@/src/lib/supabase/client");
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const handleLinkGoogle = async () => {
    const { createClient } = await import("@/src/lib/supabase/client");
    const supabase = createClient();
    await supabase.auth.linkIdentity({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      }
    });
  };

  return (
    <header className="fixed top-0 z-50 w-full border-b border-outline-variant bg-surface/80 shadow-[0_0_15px_rgba(182,247,0,0.15)] backdrop-blur-md">
      {/* Mobile Layout */}
      <div className="flex h-16 items-center justify-between px-md md:hidden">
        <div className="w-10" />
        <Link href="/" className="font-headline-lg-mobile text-headline-lg-mobile tracking-tighter text-primary italic uppercase cursor-pointer">
          AURASUS
        </Link>
        {profile ? (
          <Link href={`/profile/${profile.codename}`} className="flex h-8 w-8 items-center justify-center rounded-full overflow-hidden border border-outline-variant transition-colors hover:border-primary">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt={profile.codename} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-primary to-secondary" />
            )}
          </Link>
        ) : (
          <button className="cursor-pointer text-on-surface-variant transition-colors duration-200 hover:text-primary active:scale-95">
            <span className="material-symbols-outlined">account_circle</span>
          </button>
        )}
      </div>

      {/* Desktop Layout */}
      <div className="hidden h-16 items-center justify-between px-md md:flex">
        {/* Logo + Version */}
        <div className="flex items-center gap-sm">
          <Link href="/" className="font-headline-lg text-headline-lg tracking-tighter text-primary italic uppercase cursor-pointer">
            AURASUS
          </Link>
          <span className="font-label-data text-label-data text-primary-fixed-dim opacity-50">
            v0.1.0-DEV
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex items-center gap-xl">
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`font-label-mono text-label-mono uppercase transition-colors duration-200 active:scale-95 ${isActive ? "font-bold text-primary" : "text-on-surface-variant hover:text-primary"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Account */}
        <div className="flex items-center gap-lg">
          <div className="h-6 w-px bg-outline-variant" />
          {profile ? (
            <div className="flex items-center gap-md">
              {!isGoogleLinked && (
                <button
                  onClick={handleLinkGoogle}
                  className="flex items-center gap-2 rounded-full border border-primary/50 bg-primary/10 px-3 py-1 text-xs font-label-mono text-primary transition-colors hover:bg-primary/20"
                >
                  <svg className="h-3 w-3" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="currentColor" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="currentColor" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="currentColor" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="currentColor" />
                  </svg>
                  Link
                </button>
              )}
              <button
                onClick={handleLogout}
                title="Disconnect"
                className="cursor-pointer text-error/80 hover:text-error transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
              </button>
              <Link href={`/profile/${profile.codename}`} className="flex h-8 w-8 items-center justify-center rounded-full overflow-hidden border border-outline-variant transition-colors hover:border-primary">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt={profile.codename} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-primary to-secondary" />
                )}
              </Link>
            </div>
          ) : (
            <button className="cursor-pointer text-primary transition-colors hover:text-primary-fixed">
              <span className="material-symbols-outlined">account_circle</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}