"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProfile } from "./AuthProvider";

const NAV_ITEMS = [
  { href: "/feed", label: "Feed", icon: "rss_feed" },
  { href: "/explore", label: "Explore", icon: "explore" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard" },
];

export default function TopBar() {
  const pathname = usePathname();
  const { profile, isGoogleLinked } = useProfile();

  const handleLogout = async () => {
    const { createClient } = await import("@/src/lib/supabase/client");
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/";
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
                <span className="text-[10px] font-label-mono text-on-surface-variant/50 uppercase">Guest</span>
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