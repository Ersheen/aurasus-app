"use client";

import Link from "next/link";
import { useMemo } from "react";

interface ProfileCardProps {
  codename: string;
  avatarUrl: string | null;
  auraDominant: string;
  size: "sm" | "md" | "lg";
  linkToProfile?: boolean;
  profileUrl?: string;
  hideName?: boolean;
}

const colorPalette = [
  "from-[#bcff00] to-[#00f0ff]",
  "from-[#00f0ff] to-[#cf5cff]",
  "from-[#cf5cff] to-[#bcff00]",
  "from-[#ff003c] to-[#00f0ff]",
  "from-[#ffaa00] to-[#cf5cff]",
];

export default function ProfileCard({
  codename,
  avatarUrl,
  auraDominant,
  size,
  linkToProfile = true,
  profileUrl,
  hideName = false,
}: ProfileCardProps) {
  const { avatarSize, textClass } = useMemo(() => {
    switch (size) {
      case "sm":
        return { avatarSize: 32, textClass: "text-[12px]" };
      case "md":
        return { avatarSize: 40, textClass: "text-[14px]" };
      case "lg":
        return { avatarSize: 64, textClass: "text-[16px]" };
      default:
        return { avatarSize: 40, textClass: "text-[14px]" };
    }
  }, [size]);

  const gradientClass = useMemo(() => {
    if (avatarUrl) return "";
    let hash = 0;
    for (let i = 0; i < codename.length; i++) {
      hash = codename.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colorPalette[Math.abs(hash) % colorPalette.length];
  }, [codename, avatarUrl]);

  const displayCodename = codename === "admin" ? "ADMIN" : codename;
  const fallbackText = codename === "admin" ? "AD" : codename.slice(0, 2).toUpperCase();
  const href = profileUrl || `/profile/${codename}`;

  const content = (
    <div className="flex items-center gap-2 md:gap-3">
      <div className={`aura-ring aura-ring-${auraDominant} rounded-full flex-shrink-0 p-1`}>
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayCodename}
            loading="lazy"
            className="rounded-full object-cover"
            style={{ width: avatarSize, height: avatarSize }}
          />
        ) : codename === "admin" ? (
          <div
            className="rounded-full flex items-center justify-center bg-gradient-to-br from-brand-cyan to-brand-purple text-[#131313]"
            style={{ width: avatarSize, height: avatarSize }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: avatarSize * 0.5 }}>shield</span>
          </div>
        ) : (
          <div
            className={`rounded-full flex items-center justify-center bg-gradient-to-br ${gradientClass} text-[#131313] font-headline-xl`}
            style={{ width: avatarSize, height: avatarSize, fontSize: avatarSize * 0.4 }}
          >
            {fallbackText}
          </div>
        )}
      </div>
      {!hideName && (
        <div className="flex-1 min-w-0">
          <div className={`font-headline-lg ${textClass} ${codename === "admin" ? "text-brand-cyan" : "text-[#e5e2e1]"} font-bold truncate`}>
            @{displayCodename}
          </div>
        </div>
      )}
    </div>
  );

  if (linkToProfile) {
    return (
      <Link href={href} className="hover:opacity-80 transition-opacity">
        {content}
      </Link>
    );
  }

  return content;
}
