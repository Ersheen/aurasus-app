"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useComposer } from "./ComposerProvider";
import { useProfile } from "./AuthProvider";
import ProfileCard from "./ProfileCard";

const NAV_ITEMS = [
  { href: "/feed", label: "Feed", icon: "rss_feed" },
  { href: "/explore", label: "Explore", icon: "explore" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard" },
];

export default function SideNav() {
  const pathname = usePathname();
  const { openComposer } = useComposer();
  const { profile } = useProfile();

  const dynamicNavItems = [
    ...NAV_ITEMS,
    { href: profile ? `/profile/${profile.codename}` : "/profile", label: "Profile", icon: "person" }
  ];

  return (
    <aside className="fixed left-0 top-16 z-40 hidden h-[calc(100vh-4rem)] w-64 flex-col border-r border-outline-variant bg-surface-container-lowest py-lg lg:flex">
      {/* Identity Block */}
      <div className="mb-lg px-md">
        {profile ? (
          <div className="flex flex-col gap-sm">
            <ProfileCard
              codename={profile.codename}
              avatarUrl={profile.avatarUrl}
              auraDominant={profile.auraDominant}
              size="md"
              linkToProfile={true}
            />
            <div className="font-label-mono text-label-mono text-primary">
              @{profile.codename}
            </div>
          </div>
        ) : (
          <div className="mb-xs flex items-center gap-md">
            <div className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-surface-container">
              <div className="absolute inset-0 bg-gradient-to-br from-primary-fixed to-secondary opacity-20 blur-sm" />
              <span
                className="material-symbols-outlined z-10 text-lg text-primary-fixed"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                fingerprint
              </span>
            </div>
            <div>
              <div className="font-headline-lg text-sm uppercase text-primary">
                ANONYMOUS
              </div>
              <div className="font-label-data text-label-data text-on-surface-variant">
                Mode: Active
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Button */}
      <div className="mb-lg px-md">
        <button
          onClick={openComposer}
          className="btn-primary flex w-full cursor-pointer items-center justify-center gap-2 py-2 font-bold"
        >
          <span className="material-symbols-outlined text-sm">add</span>
          Create
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex flex-1 flex-col">
        {dynamicNavItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-md px-md py-sm font-label-mono text-label-mono uppercase transition-all duration-200 hover:translate-x-1 hover:bg-surface-container-highest ${
                isActive
                  ? "border-r-2 border-primary bg-primary/5 text-primary"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <span
                className="material-symbols-outlined"
                style={
                  isActive
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer Status & Logout */}
      <div className="mt-auto border-t border-outline-variant/30 px-md pt-md pb-md">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 font-label-data text-label-data text-on-surface-variant">
            <span className="material-symbols-outlined text-[14px]">lock</span>
            Sealed Connection
          </div>
          <div className="flex items-center gap-2 font-label-data text-label-data text-on-surface-variant">
            <span className="material-symbols-outlined text-[14px]">
              security
            </span>
            Status: Stealth
          </div>
          {profile && (
            <button
              onClick={async () => {
                const { createClient } = await import('@/src/lib/supabase/client');
                const supabase = createClient();
                await supabase.auth.signOut();
                window.location.href = '/';
              }}
              className="mt-2 flex items-center gap-2 font-label-mono text-label-mono text-error hover:text-error/80 transition-colors cursor-pointer w-full text-left"
            >
              <span className="material-symbols-outlined text-[14px]">logout</span>
              DISCONNECT
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
