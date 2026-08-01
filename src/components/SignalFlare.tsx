"use client";

interface SignalFlareProps {
  flareLevel: "none" | "warm" | "hot" | "supernova";
  children: React.ReactNode;
}

const FLARE_LABELS: Record<string, { label: string; icon: string; color: string }> = {
  warm: { label: "Warming Up", icon: "local_fire_department", color: "text-yellow-400" },
  hot: { label: "On Fire", icon: "local_fire_department", color: "text-orange-400" },
  supernova: { label: "SUPERNOVA", icon: "explosion", color: "text-red-400" },
};

export default function SignalFlare({ flareLevel, children }: SignalFlareProps) {
  if (flareLevel === "none") return <>{children}</>;

  const config = FLARE_LABELS[flareLevel];
  const flareClass = `signal-flare-${flareLevel}`;

  return (
    <div className={`relative ${flareClass} rounded-sm transition-all duration-500`}>
      {/* Flare badge */}
      <div className={`absolute -top-2 right-2 z-20 flex items-center gap-1 rounded-full bg-surface-container-highest px-2 py-0.5 font-label-data text-label-data ${config.color}`}>
        <span className="material-symbols-outlined text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>
          {config.icon}
        </span>
        <span className="uppercase">{config.label}</span>
      </div>
      {children}
    </div>
  );
}
