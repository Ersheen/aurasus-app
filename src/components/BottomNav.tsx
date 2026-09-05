"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProfile } from "./AuthProvider";

const NAV_ITEMS = [
  { href: "/feed", label: "Feed", icon: "rss_feed" },
  { href: "/explore", label: "Explore", icon: "explore" },
  { href: "/leaderboard", label: "Board", icon: "leaderboard" },
];

export default function BottomNav() {
  const pathname = usePathname();
  const { profile, signOut } = useProfile();

  const dynamicNavItems = [
    ...NAV_ITEMS,
    { href: profile ? `/profile/${profile.codename}` : "/feed", label: "Profile", icon: "person", isProfile: true }
  ];

  return (
    <nav className="fixed bottom-0 left-0 z-50 flex h-16 md:h-20 w-full items-center justify-around rounded-t-xl bg-surface/95 px-1 md:px-2 pb-safe shadow-[0_-5px_20px_rgba(0,0,0,0.5)] backdrop-blur-xl md:hidden">
      {dynamicNavItems.map((item) => {
        const isActive =
          pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            className={`flex flex-col items-center justify-center font-label-data text-label-data transition-transform duration-150 active:scale-90 min-w-0 ${
              isActive
                ? "rounded-xl bg-primary/10 px-2 py-1 text-primary"
                : "text-on-surface-variant hover:text-primary"
            }`}
          >
            {(item as any).isProfile && profile?.avatarUrl ? (
              <img src={profile.avatarUrl} alt="Profile" className="mb-0.5 h-5 w-5 md:h-6 md:w-6 rounded-full object-cover" />
            ) : (
              <span
                className="material-symbols-outlined mb-0.5 md:mb-1"
                style={
                  isActive
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>
            )}
            <span className="text-[9px] md:text-[10px]">{item.label}</span>
          </Link>
        );
      })}
      <button
        onClick={signOut}
        className="flex flex-col items-center justify-center font-label-data text-label-data text-on-surface-variant hover:text-error transition-all duration-150 active:scale-90 min-w-0"
      >
        <span className="material-symbols-outlined mb-0.5 md:mb-1">logout</span>
        <span className="text-[9px] md:text-[10px]">Logout</span>
      </button>
    </nav>
  );
}
