"use client";

import { useState, useEffect } from "react";
import { Lock, Unlock } from "lucide-react";

interface SealedTextProps {
  text: string;
  reactionCount: number;
  threshold: number;
}

export default function SealedText({ text, reactionCount, threshold }: SealedTextProps) {
  const [revealedChars, setRevealedChars] = useState<
    { char: string; revealed: boolean }[]
  >([]);

  // Split text into characters
  useEffect(() => {
    const chars = text.split("").map((c) => ({
      char: c,
      revealed: c === " " || c === "\n", // Spaces and newlines are always revealed
    }));
    setRevealedChars(chars);
  }, [text]);

  // Reveal characters based on reaction percentage
  useEffect(() => {
    const percentRevealed = Math.min(reactionCount / threshold, 1);
    const totalRevealable = revealedChars.filter((c) => c.char !== " " && c.char !== "\n").length;
    const numToReveal = Math.floor(totalRevealable * percentRevealed);

    let revealedSoFar = 0;
    setRevealedChars((current) =>
      current.map((c) => {
        if (c.char === " " || c.char === "\n") return c;
        const isRevealed = revealedSoFar < numToReveal;
        revealedSoFar++;
        return { ...c, revealed: isRevealed };
      })
    );
  }, [reactionCount, threshold, text]); // Dependencies on reactionCount and threshold

  const isFullyRevealed = reactionCount >= threshold;

  return (
    <div className="relative group">
      <div className="flex flex-wrap gap-[1px]">
        {revealedChars.map((c, i) => {
          if (c.char === "\n") {
            return <div key={i} className="basis-full h-0" />;
          }
          if (c.char === " ") {
            return <span key={i} className="w-2"></span>;
          }
          return (
            <span
              key={i}
              className={c.revealed ? "sealed-char revealed text-on-surface" : "sealed-char"}
            >
              {c.revealed ? c.char : "█"}
            </span>
          );
        })}
      </div>
      
      {!isFullyRevealed && (
        <div className="absolute -bottom-6 right-0 font-label-mono text-[10px] text-brand-cyan/60 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Lock size={10} />
          SEALED {reactionCount}/{threshold}
        </div>
      )}
      {isFullyRevealed && (
        <div className="absolute -bottom-6 right-0 font-label-mono text-[10px] text-primary/60 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Unlock size={10} />
          SEAL BROKEN
        </div>
      )}
    </div>
  );
}
