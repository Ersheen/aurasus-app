"use client";

import { useMemo } from "react";

const CIPHER_CHARS = "ΔΩψξφλσπβγδΣΠΦ0123456789ABCDEFabcdef";

interface EncryptedTextProps {
  text: string;
  reactionCount: number;
  threshold: number;
}

export default function EncryptedText({ text, reactionCount, threshold }: EncryptedTextProps) {
  const revealPercentage = Math.min(1, reactionCount / threshold);
  const isFullyRevealed = revealPercentage >= 1;

  const renderedChars = useMemo(() => {
    const chars = text.split("");
    const totalChars = chars.length;
    const charsToReveal = Math.floor(totalChars * revealPercentage);

    // Deterministic reveal order based on char position (seeded)
    const revealOrder = chars.map((_, i) => i).sort((a, b) => {
      const hashA = ((a * 2654435761) >>> 0) % 1000;
      const hashB = ((b * 2654435761) >>> 0) % 1000;
      return hashA - hashB;
    });

    const revealedSet = new Set(revealOrder.slice(0, charsToReveal));

    return chars.map((char, i) => {
      if (char === " " || char === "\n") return { char, revealed: true };
      const isRevealed = revealedSet.has(i);
      const cipherChar = CIPHER_CHARS[(i * 7 + 3) % CIPHER_CHARS.length];
      return {
        char: isRevealed ? char : cipherChar,
        revealed: isRevealed,
      };
    });
  }, [text, revealPercentage]);

  return (
    <div className="relative">
      <p className="mb-md font-body-md leading-relaxed">
        {renderedChars.map((c, i) => (
          <span
            key={i}
            className={c.revealed ? "encrypted-char revealed text-on-surface" : "encrypted-char"}
          >
            {c.char}
          </span>
        ))}
      </p>
      {!isFullyRevealed && (
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-container-highest">
            <div
              className="h-full bg-gradient-to-r from-brand-cyan to-brand-purple transition-all duration-500"
              style={{ width: `${revealPercentage * 100}%` }}
            />
          </div>
          <span className="font-label-data text-label-data text-brand-cyan whitespace-nowrap">
            {reactionCount}/{threshold} to decrypt
          </span>
        </div>
      )}
    </div>
  );
}
