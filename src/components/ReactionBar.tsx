"use client";

import { useState, useEffect } from "react";
import { toggleReactionAction } from "@/src/app/actions";

export type ReactionType = "based" | "emotional_damage" | "vibes" | "l" | "w" | "sus" | "acknowledged";

export interface ReactionCount {
  type: ReactionType;
  count: number;
  userReacted?: boolean;
}

const REACTION_CONFIG: Record<
  ReactionType,
  { label: string; shortLabel: string; colorClass: string; activeBg: string; activeBorder: string }
> = {
  based: {
    label: "Based",
    shortLabel: "🔥",
    colorClass: "text-secondary-container",
    activeBg: "bg-secondary-container/10",
    activeBorder: "border-secondary-container/50",
  },
  emotional_damage: {
    label: "Emotional Damage",
    shortLabel: "💀",
    colorClass: "text-error",
    activeBg: "bg-error/10",
    activeBorder: "border-error/50",
  },
  vibes: {
    label: "Vibes",
    shortLabel: "✨",
    colorClass: "text-tertiary-fixed",
    activeBg: "bg-tertiary-fixed/10",
    activeBorder: "border-tertiary-fixed/50",
  },
  l: {
    label: "L",
    shortLabel: "L",
    colorClass: "text-on-surface-variant",
    activeBg: "bg-on-surface-variant/10",
    activeBorder: "border-on-surface-variant/50",
  },
  w: {
    label: "W",
    shortLabel: "W",
    colorClass: "text-primary-fixed",
    activeBg: "bg-primary-fixed/10",
    activeBorder: "border-primary-fixed/50",
  },
  sus: {
    label: "Sus",
    shortLabel: "👀",
    colorClass: "text-brand-accent",
    activeBg: "bg-brand-accent/10",
    activeBorder: "border-brand-accent/50",
  },
  acknowledged: {
    label: "Acknowledged",
    shortLabel: "✓",
    colorClass: "text-brand-cyan",
    activeBg: "bg-brand-cyan/10",
    activeBorder: "border-brand-cyan/50",
  },
};

interface ReactionBarProps {
  initialReactions: ReactionCount[];
  storyId: string;
  onReactionChange?: (totalCount: number) => void;
}

export default function ReactionBar({
  initialReactions,
  storyId,
  onReactionChange,
}: ReactionBarProps) {
  const [reactions, setReactions] = useState<ReactionCount[]>(initialReactions);
  const [showAll, setShowAll] = useState(false);

  const serializedInitial = JSON.stringify(
    initialReactions.map((r) => ({ t: r.type, c: r.count }))
  );

  useEffect(() => {
    setReactions((prev) => {
      const incomingMap = new Map(initialReactions.map(r => [r.type, r]));
      const merged = [...initialReactions];
      for (const r of prev) {
        if (!incomingMap.has(r.type) && r.userReacted) {
          merged.push(r);
        }
      }

      const nextState = merged.map((incoming) => {
        const local = prev.find((r) => r.type === incoming.type);
        return {
          ...incoming,
          userReacted: local?.userReacted ?? incoming.userReacted,
        };
      });

      if (onReactionChange) {
        onReactionChange(nextState.reduce((acc, r) => acc + r.count, 0));
      }
      
      return nextState;
    });
  }, [serializedInitial]);

  const toggleReaction = async (type: ReactionType) => {
    setReactions((current) => {
      const exists = current.some((r) => r.type === type);
      
      let nextState;
      if (!exists) {
        nextState = [...current, { type, count: 1, userReacted: true }];
      } else {
        nextState = current.map((r) => {
          if (r.type === type) {
            const isReacting = !r.userReacted;
            return {
              ...r,
              count: isReacting ? r.count + 1 : Math.max(0, r.count - 1),
              userReacted: isReacting,
            };
          }
          return r;
        });
      }
      
      if (onReactionChange) {
        onReactionChange(nextState.reduce((acc, r) => acc + r.count, 0));
      }
      
      return nextState;
    });

    try {
      if (storyId) {
        await toggleReactionAction(storyId, type);
        const { createClient } = await import("@/src/lib/supabase/client");
        const supabase = createClient();
        supabase.channel("realtime_sync").send({
          type: "broadcast",
          event: "reaction_updated",
          payload: { storyId },
        });
      }
    } catch (err) {
      console.error("Failed to toggle reaction:", err);
    }
  };

  const ALL_TYPES: ReactionType[] = ["based", "emotional_damage", "vibes", "l", "w", "sus"];
  const visibleTypes = reactions.map(r => r.type);
  const availableTypes = ALL_TYPES.filter(t => !visibleTypes.includes(t));

  // Show reactions with counts first, then default empty ones
  const reactionsWithCount = reactions.filter(r => r.count > 0 || r.userReacted);
  const reactionsEmpty = reactions.filter(r => r.count === 0 && !r.userReacted);
  const displayReactions = showAll ? reactions : [...reactionsWithCount, ...reactionsEmpty.slice(0, 3)];

  return (
    <div className="flex flex-wrap items-center gap-1 md:gap-1.5">
      {displayReactions.map((reaction) => {
        const config = REACTION_CONFIG[reaction.type];
        if (!config) return null;
        const isActive = reaction.userReacted;

        return (
          <button
            key={reaction.type}
            onClick={() => toggleReaction(reaction.type)}
            title={config.label}
            className={`flex shrink-0 cursor-pointer items-center gap-0.5 md:gap-1 rounded-full border px-1.5 py-0.5 md:px-2.5 md:py-1 font-label-data text-label-data transition-all duration-200 active:scale-95 touch-manipulation ${
              isActive
                ? `${config.activeBg} ${config.activeBorder}`
                : "border-outline-variant/20 bg-surface-container-high/50 hover:border-outline-variant/50"
            }`}
          >
            <span className="text-[12px] md:text-[13px] leading-none">{config.shortLabel}</span>
            {reaction.count > 0 && (
              <span className={isActive ? config.colorClass : "text-on-surface-variant"}>
                {reaction.count}
              </span>
            )}
          </button>
        );
      })}

      {reactionsEmpty.length > 3 && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="flex shrink-0 cursor-pointer items-center rounded-full border border-outline-variant/20 bg-surface-container-high/50 px-1.5 py-0.5 md:px-2 md:py-1 font-label-data text-label-data text-on-surface-variant/50 transition-all hover:border-outline-variant/50 touch-manipulation"
        >
          +{reactionsEmpty.length - 3}
        </button>
      )}

      {/* Add Reaction Button & Popover */}
      {availableTypes.length > 0 && (
        <div className="relative shrink-0">
          <button
            onClick={() => setShowAll(!showAll)}
            className="flex cursor-pointer h-6 w-6 md:h-8 md:w-8 items-center justify-center rounded-full border border-outline-variant/20 bg-surface-container-high/50 transition-all duration-200 hover:border-outline-variant/50 touch-manipulation"
          >
            <span className="material-symbols-outlined text-[14px] md:text-[16px]">
              add
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
