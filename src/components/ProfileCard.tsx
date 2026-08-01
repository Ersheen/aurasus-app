"use client";

import Link from "next/link";
import { useMemo } from "react";

interface ProfileCardProps {
  codename: string;
  avatarUrl: string | null;
  auraDominant: string;
  size: "sm" | "md" | "lg";
  linkToProfile?: boolean;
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

  const fallbackText = codename.slice(0, 2).toUpperCase();

  const content = (
    <div className="flex items-center gap-3">
      <div className={`aura-ring aura-ring-${auraDominant} rounded-full flex-shrink-0 p-1`}>
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={codename}
            className="rounded-full object-cover"
            style={{ width: avatarSize, height: avatarSize }}
          />
        ) : (
          <div
            className={`rounded-full flex items-center justify-center bg-gradient-to-br ${gradientClass} text-[#131313] font-headline-xl`}
            style={{ width: avatarSize, height: avatarSize, fontSize: avatarSize * 0.4 }}
          >
            {fallbackText}
          </div>
        )}
      </div>
      <div className={`font-headline-lg ${textClass} text-[#e5e2e1] font-bold`}>
        @{codename}
      </div>
    </div>
  );

  if (linkToProfile) {
    return (
      <Link href={`/profile/${codename}`} className="hover:opacity-80 transition-opacity">
        {content}
      </Link>
    );
  }

  return content;
}
