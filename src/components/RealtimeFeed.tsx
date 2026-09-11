"use client";

import { useEffect, useState } from "react";
import StoryCard, { Story, AuraColor } from "./StoryCard";
import { createClient } from "@/src/lib/supabase/client";

export default function RealtimeFeed({
  initialStories,
  currentSessionHash,
  viewerIsUnderAge = false,
  viewerShowNsfw = true,
}: {
  initialStories: Story[];
  currentSessionHash?: string | null;
  viewerIsUnderAge?: boolean;
  viewerShowNsfw?: boolean;
}) {
  const [stories, setStories] = useState<Story[]>(initialStories);
  const supabase = createClient();

  useEffect(() => {
    // Subscribe to new stories being inserted
    const storyChannel = supabase
      .channel("realtime_stories")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "stories" },
        (payload) => {
          const newRow = payload.new;
          
          // Filter NSFW stories for underage users or those with NSFW off
          if (newRow.is_nsfw && viewerIsUnderAge) return;
          if (newRow.is_nsfw && !viewerShowNsfw && !viewerIsUnderAge) return;
          
          setStories((current) => {
            // Check if we already have this story (optimistic UI might have added it)
            if (current.some(s => s.id === newRow.id)) return current;
            
            const newIndex = String(current.length + 1).padStart(3, "0");
            
            const newStory: Story = {
              id: newRow.id,
              index: newIndex,
              authorId: newRow.author_id,
              authorAvatar: newRow.author_avatar || null,
              authorAuraDominant: newRow.author_aura_dominant || "primary",
              timestamp: "Just now",
              auraColor: newRow.aura_color as AuraColor,
              type: newRow.type as "text" | "audio",
              content: newRow.content,
              duration: newRow.duration,
              reactions: [
                { type: "based", count: 0, userReacted: false },
                { type: "vibes", count: 0, userReacted: false },
                { type: "sus", count: 0, userReacted: false },
              ],
              isMine: newRow.author_hash === currentSessionHash,
              isSealed: newRow.is_sealed || false,
              RevealThreshold: newRow.reveal_threshold || 10,
              signalFlare: newRow.signal_flare || "none",
              isAdminPost: newRow.is_admin_post || false,
              imageUrl: newRow.image_url || null,
              comments: [],
              isNsfw: newRow.is_nsfw || false,
              viewerIsUnderAge,
              viewerShowNsfw,
            };
            return [newStory, ...current];
          });
        }
      )
      .subscribe();

    // Listen for custom broadcasts from other windows when they toggle a reaction.
    // This perfectly bypasses Postgres replication limitations.
    const reactionChannel = supabase
      .channel("realtime_sync")
      .on(
        "broadcast",
        { event: "reaction_updated" },
        async (payload) => {
          const { storyId } = payload.payload;
          if (!storyId) return;

          // Fetch fresh reaction counts for this specific story
          const { data } = await supabase
            .from("reactions")
            .select("reaction_type")
            .eq("story_id", storyId);

          if (!data) return;

          // Count reactions by type
          const counts: Record<string, number> = {};
          data.forEach((r: any) => {
            counts[r.reaction_type] = (counts[r.reaction_type] || 0) + 1;
          });

          const ALL_TYPES = ["based", "emotional_damage", "vibes", "l", "w", "sus", "acknowledged"];

          setStories((current) =>
            current.map((s) => {
              if (s.id !== storyId) return s;

              let updatedReactions = ALL_TYPES
                .map((type) => ({
                  type: type as any,
                  count: counts[type] || 0,
                  userReacted:
                    s.reactions.find((r) => r.type === type)?.userReacted ||
                    false,
                }))
                .filter(
                  (r) =>
                    r.count > 0 ||
                    r.userReacted ||
                    ["based", "vibes", "sus"].includes(r.type)
                );

              return { ...s, reactions: updatedReactions };
            })
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(storyChannel);
      supabase.removeChannel(reactionChannel);
    };
  }, [supabase]);

  return (
    <div className="flex flex-col divide-y divide-[#262626]">
      {stories.length === 0 ? (
        <div className="p-xl text-center font-label-mono text-on-surface-variant">
          &gt; NO STORIES FOUND IN DATABANK..._
        </div>
      ) : (
        stories.map((story) => <StoryCard key={story.id} story={story} />)
      )}
    </div>
  );
}
