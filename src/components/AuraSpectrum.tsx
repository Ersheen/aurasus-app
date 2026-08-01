"use client";

interface AuraSpectrumProps {
  spectrum: {
    primary: number;
    secondary: number;
    tertiary: number;
    error: number;
    brand: number;
  };
  size?: number;
}

const AURA_CONFIG = [
  { key: "primary", label: "Hyped", color: "#bcff00" },
  { key: "secondary", label: "Deep", color: "#cf5cff" },
  { key: "tertiary", label: "Chill", color: "#00f0ff" },
  { key: "error", label: "Chaotic", color: "#ffb4ab" },
  { key: "brand", label: "Based", color: "#00f0ff" },
];

export default function AuraSpectrum({ spectrum, size = 200 }: AuraSpectrumProps) {
  const total = Object.values(spectrum).reduce((a, b) => a + b, 0);
  if (total === 0) {
    return (
      <div className="flex flex-col items-center gap-2">
        <div
          className="rounded-full border border-outline-variant/30 flex items-center justify-center"
          style={{ width: size, height: size }}
        >
          <span className="font-label-mono text-label-mono text-on-surface-variant uppercase">No Aura Yet</span>
        </div>
      </div>
    );
  }

  const center = size / 2;
  const radius = size / 2 - 8;
  const innerRadius = radius * 0.6;
  let currentAngle = -90; // Start from top

  const segments = AURA_CONFIG.map((config) => {
    const value = spectrum[config.key as keyof typeof spectrum] || 0;
    const percentage = value / total;
    const angle = percentage * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;

    // SVG arc path
    const startOuter = polarToCartesian(center, center, radius, startAngle);
    const endOuter = polarToCartesian(center, center, radius, endAngle);
    const startInner = polarToCartesian(center, center, innerRadius, endAngle);
    const endInner = polarToCartesian(center, center, innerRadius, startAngle);
    const largeArc = angle > 180 ? 1 : 0;

    const path = [
      `M ${startOuter.x} ${startOuter.y}`,
      `A ${radius} ${radius} 0 ${largeArc} 1 ${endOuter.x} ${endOuter.y}`,
      `L ${startInner.x} ${startInner.y}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${endInner.x} ${endInner.y}`,
      "Z",
    ].join(" ");

    return { ...config, path, percentage, value };
  }).filter((s) => s.value > 0);

  return (
    <div className="flex flex-col items-center gap-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {segments.map((seg) => (
          <path
            key={seg.key}
            d={seg.path}
            fill={seg.color}
            opacity={0.8}
            className="transition-all duration-500 hover:opacity-100"
          >
            <title>{seg.label}: {Math.round(seg.percentage * 100)}%</title>
          </path>
        ))}
        {/* Center text */}
        <text x={center} y={center - 8} textAnchor="middle" fill="#e5e2e1" fontSize="24" fontWeight="bold" fontFamily="Space Grotesk">
          {total}
        </text>
        <text x={center} y={center + 12} textAnchor="middle" fill="#c2caad" fontSize="10" fontFamily="Space Mono" style={{ textTransform: "uppercase" }}>
          posts
        </text>
      </svg>
      {/* Legend */}
      <div className="flex flex-wrap justify-center gap-3">
        {segments.map((seg) => (
          <div key={seg.key} className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full" style={{ background: seg.color }} />
            <span className="font-label-data text-label-data text-on-surface-variant">
              {seg.label} {Math.round(seg.percentage * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}
