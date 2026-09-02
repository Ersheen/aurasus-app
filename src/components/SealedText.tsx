"use client";

import { Lock, Unlock } from "lucide-react";

interface SealedTextProps {
  text: string;
  reactionCount: number;
  threshold: number;
}

/**
 * Pure render: no local state. Reveal state is derived from
 * (text, reactionCount, threshold) so it survives unmount/remount
 * and navigation between pages.
 */
export default function SealedText({ text, reactionCount, threshold }: SealedTextProps) {
  const percentRevealed = threshold > 0 ? Math.min(reactionCount / threshold, 1) : 0;
  const isFullyRevealed = reactionCount >= threshold;

  // Walk the text once and produce reveal flags based on percentRevealed
  const revealable = text.split("").filter((c) => c !== " " && c !== "\n").length;
  const numToReveal = Math.floor(revealable * percentRevealed);

  let revealedSoFar = 0;
  const chars = text.split("").map((c, i) => {
    if (c === "\n") return { i, kind: "br" as const };
    if (c === " ") return { i, kind: "space" as const };
    const isRevealed = revealedSoFar < numToReveal;
    revealedSoFar++;
    return { i, kind: "char" as const, char: c, revealed: isRevealed };
  });

  return (
    <div className="relative group">
      <div className="flex flex-wrap gap-[1px]">
        {chars.map((c) => {
          if (c.kind === "br") return <div key={c.i} className="basis-full h-0" />;
          if (c.kind === "space") return <span key={c.i} className="w-2"></span>;
          return (
            <span
              key={c.i}
              className={c.revealed ? "sealed-char revealed text-on-surface" : "sealed-char"}
            >
              {c.revealed ? c.char : "█"}
            </span>
          );
        })}
      </div>

      {!isFullyRevealed && (
        <div className="mt-2 font-label-mono text-[10px] text-brand-cyan/60 flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
          <Lock size={10} />
          SEALED {reactionCount}/{threshold}
        </div>
      )}
      {isFullyRevealed && (
        <div className="mt-2 font-label-mono text-[10px] text-primary/60 flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
          <Unlock size={10} />
          SEAL BROKEN
        </div>
      )}
    </div>
  );
}
