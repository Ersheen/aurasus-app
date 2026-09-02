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
  { label: string; colorClass: string; activeBg: string; activeBorder: string }
> = {
  based: {
    label: "Based",
    colorClass: "text-secondary-container",
    activeBg: "bg-secondary-container/10",
    activeBorder: "border-secondary-container/50",
  },
  emotional_damage: {
    label: "Emotional Damage",
    colorClass: "text-error",
    activeBg: "bg-error/10",
    activeBorder: "border-error/50",
  },
  vibes: {
    label: "Vibes",
    colorClass: "text-tertiary-fixed",
    activeBg: "bg-tertiary-fixed/10",
    activeBorder: "border-tertiary-fixed/50",
  },
  l: {
    label: "L",
    colorClass: "text-on-surface-variant",
    activeBg: "bg-on-surface-variant/10",
    activeBorder: "border-on-surface-variant/50",
  },
  w: {
    label: "W",
    colorClass: "text-primary-fixed",
    activeBg: "bg-primary-fixed/10",
    activeBorder: "border-primary-fixed/50",
  },
  sus: {
    label: "Sus",
    colorClass: "text-brand-accent",
    activeBg: "bg-brand-accent/10",
    activeBorder: "border-brand-accent/50",
  },
  acknowledged: {
    label: "Acknowledged",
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

  const [showPopover, setShowPopover] = useState(false);

  // Only sync from parent when the actual data changes (realtime event),
  // NOT on every re-render. Preserve local userReacted state from optimistic clicks.
  const serializedInitial = JSON.stringify(
    initialReactions.map((r) => ({ t: r.type, c: r.count }))
  );

  useEffect(() => {
    setReactions((prev) => {
      // Create a map of incoming reactions
      const incomingMap = new Map(initialReactions.map(r => [r.type, r]));
      
      // Preserve local reactions that aren't in incoming yet (optimistic)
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
          // Keep the user's own click state intact
          userReacted: local?.userReacted ?? incoming.userReacted,
        };
      });

      if (onReactionChange) {
        onReactionChange(nextState.reduce((acc, r) => acc + r.count, 0));
      }
      
      return nextState;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serializedInitial]);

  const toggleReaction = async (type: ReactionType) => {
    setShowPopover(false);
    
    setReactions((current) => {
      const exists = current.some((r) => r.type === type);
      
      let nextState;
      if (!exists) {
        // Optimistically add it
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
        
        // Broadcast the update to all other windows to trigger a clean re-fetch!
        // This perfectly bypasses Postgres replication limitations.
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

  return (
    <div className="flex flex-wrap gap-1.5 relative">
      {reactions.map((reaction) => {
        const config = REACTION_CONFIG[reaction.type];
        if (!config) return null;

        const isActive = reaction.userReacted;

        return (
          <button
            key={reaction.type}
            onClick={() => toggleReaction(reaction.type)}
            className={`flex cursor-pointer items-center gap-1 border px-2 py-1 font-label-data text-label-data transition-all duration-200 hover:scale-105 touch-manipulation ${
              isActive
                ? `${config.activeBg} ${config.activeBorder} shadow-sm`
                : "border-outline-variant/30 bg-surface-container hover:border-outline-variant hover:shadow-sm"
            }`}
          >
            <span className={config.colorClass}>{config.label}</span>
            <span
              className={isActive ? config.colorClass : "text-on-surface-variant"}
            >
              {reaction.count}
            </span>
          </button>
        );
      })}
      
      {/* Add Reaction Button & Popover */}
      {availableTypes.length > 0 && (
        <div className="relative">
          <button 
            onClick={() => setShowPopover(!showPopover)}
            className="flex cursor-pointer h-8 w-8 items-center justify-center border border-outline-variant/30 bg-surface-container rounded transition-all duration-200 hover:scale-105 hover:border-outline-variant touch-manipulation"
          >
            <span className="material-symbols-outlined text-[16px]">
              add_reaction
            </span>
          </button>
          
          {showPopover && (
            <div className="absolute top-full right-0 mt-1 z-50 flex flex-col gap-1 border border-outline-variant/50 bg-[#1a1a1a] p-1 shadow-2xl backdrop-blur-xl min-w-[160px] rounded">
              {availableTypes.map((type) => {
                const config = REACTION_CONFIG[type];
                return (
                  <button
                    key={type}
                    onClick={() => toggleReaction(type)}
                    className="flex w-full items-center gap-2 px-2.5 py-2 text-left font-label-data text-label-data transition-all duration-150 hover:bg-surface-container-highest rounded touch-manipulation"
                  >
                    <span className={config.colorClass}>{config.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
