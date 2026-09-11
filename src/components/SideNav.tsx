"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useComposer } from "./ComposerProvider";
import { useProfile } from "./AuthProvider";
import ProfileCard from "./ProfileCard";
import toast from "react-hot-toast";
import { updateNsfwPreferenceAction } from "@/src/app/actions";

const NAV_ITEMS = [
  { href: "/feed", label: "Feed", icon: "rss_feed" },
  { href: "/explore", label: "Explore", icon: "explore" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard" },
];

export default function SideNav() {
  const pathname = usePathname();
  const { openComposer } = useComposer();
  const { profile, signOut, isAnonymous, connectGoogle } = useProfile();

  const dynamicNavItems = [
    ...NAV_ITEMS,
    { href: profile ? `/profile/${profile.codename}` : "/feed", label: "Profile", icon: "person" }
  ];

  return (
    <aside className="fixed left-0 top-16 z-40 hidden h-[calc(100vh-4rem)] w-64 flex-col border-r border-outline-variant bg-surface-container-lowest py-lg lg:flex">
      <div className="mb-lg px-md">
        {profile ? (
          <div className="flex flex-col gap-sm">
            <ProfileCard codename={profile.codename} avatarUrl={profile.avatarUrl} auraDominant={profile.auraDominant} size="md" linkToProfile={true} />
            <div className="font-label-mono text-label-mono text-primary">@{profile.codename}</div>
          </div>
        ) : (
          <div className="mb-xs flex items-center gap-md">
            <div className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-surface-container">
              <div className="absolute inset-0 bg-gradient-to-br from-primary-fixed to-secondary opacity-20 blur-sm" />
              <span className="material-symbols-outlined z-10 text-lg text-primary-fixed" style={{ fontVariationSettings: "'FILL' 1" }}>fingerprint</span>
            </div>
            <div>
              <div className="font-headline-lg text-sm uppercase text-primary">ANONYMOUS</div>
              <div className="font-label-data text-label-data text-on-surface-variant">Mode: Active</div>
            </div>
          </div>
        )}
      </div>

      <div className="mb-lg px-md">
        <button onClick={openComposer} className="btn-primary flex w-full cursor-pointer items-center justify-center gap-2 py-2 font-bold">
          <span className="material-symbols-outlined text-sm">add</span> Create
        </button>
      </div>

      <nav className="flex flex-1 flex-col">
        {dynamicNavItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link key={item.href} href={item.href} prefetch={true} className={`flex items-center gap-md px-md py-sm font-label-mono text-label-mono uppercase transition-all duration-200 hover:translate-x-1 hover:bg-surface-container-highest ${isActive ? "border-r-2 border-primary bg-primary/5 text-primary" : "text-on-surface-variant hover:text-primary"}`}>
              <span className="material-symbols-outlined" style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-outline-variant/30 px-md pt-md pb-md">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 font-label-data text-label-data text-on-surface-variant">
            <span className="material-symbols-outlined text-[14px]">lock</span> Sealed Connection
          </div>
          <div className="flex items-center gap-2 font-label-data text-label-data text-on-surface-variant">
            <span className="material-symbols-outlined text-[14px]">security</span> Status: Stealth
          </div>
          {/* NSFW Toggle — only for 18+ users */}
          {profile && !profile.isUnderAge && (
            <div className="flex items-center justify-between mt-1">
              <div className="flex items-center gap-2 font-label-data text-label-data text-on-surface-variant">
                <span className="material-symbols-outlined text-[14px]">18_up_rating</span> NSFW Content
              </div>
              <button
                onClick={async () => {
                  const newValue = !profile.showNsfw;
                  try {
                    await updateNsfwPreferenceAction(newValue);
                    // Force page reload to apply the new setting everywhere
                    window.location.reload();
                  } catch (e: any) {
                    toast.error(e.message || "Failed to update preference");
                  }
                }}
                className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors ${
                  profile.showNsfw ? "bg-error" : "bg-surface-container-highest"
                }`}
                title={profile.showNsfw ? "NSFW content is visible — click to hide" : "NSFW content is hidden — click to show"}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    profile.showNsfw ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          )}
          {profile && isAnonymous && (
            <button onClick={async () => {
              try {
                await connectGoogle();
              } catch (e: any) {
                toast.error(e.message || "Failed to connect Google");
              }
            }} className="mt-2 flex items-center gap-2 font-label-mono text-label-mono text-brand-cyan hover:text-brand-cyan/80 transition-colors cursor-pointer w-full text-left">
              <svg style={{ width: '14px', height: '14px', flexShrink: 0 }} viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg> LINK GOOGLE
            </button>
          )}
          <div className="flex items-center gap-3 mt-2">
            <Link href="/privacy" className="font-label-data text-label-data text-on-surface-variant/50 hover:text-on-surface-variant transition-colors">Privacy</Link>
            <span className="text-on-surface-variant/20">·</span>
            <Link href="/terms" className="font-label-data text-label-data text-on-surface-variant/50 hover:text-on-surface-variant transition-colors">Terms</Link>
          </div>
          {profile && (
            <button onClick={signOut} className="mt-2 flex items-center gap-2 font-label-mono text-label-mono text-error hover:text-error/80 transition-colors cursor-pointer w-full text-left">
              <span className="material-symbols-outlined text-[14px]">logout</span> SIGN OUT
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}