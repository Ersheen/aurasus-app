import { createClient } from "@/src/lib/supabase/server";
import { Story, AuraColor } from "@/src/components/StoryCard";
import RealtimeFeed from "@/src/components/RealtimeFeed";
import ComposerTrigger from "@/src/components/ComposerTrigger";

export const revalidate = 60; // Refresh trending every 60s

function formatTimeAgo(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return `${diffInSeconds}s ago`;
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  return `${diffInDays}d ago`;
}

export default async function ExplorePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const sessionId = user?.id;

  // Fetch recent stories to find trending ones
  const { data: dbStories } = await supabase
    .from("stories")
    .select(`
      id, author_id, aura_color, type, content, duration, created_at, session_id,
      is_phantom, phantom_expires_at, is_encrypted, decrypt_threshold, signal_flare,
      profile_id,
      profiles:profile_id ( codename, avatar_url, aura_dominant ),
      reactions ( reaction_type, session_id )
    `)
    .order("created_at", { ascending: false })
    .limit(100);

  let stories: Story[] = (dbStories || [])
    .filter((row: any) => {
      if (row.is_phantom && row.phantom_expires_at) {
        return new Date(row.phantom_expires_at) > new Date();
      }
      return true;
    })
    .map((row: any, i: number) => {
    let totalReactions = 0;
    const reactionCounts: Record<string, { count: number; userReacted: boolean }> = {};
    const ALL_REACTION_TYPES = ["based", "emotional_damage", "vibes", "l", "w", "sus"];

    ALL_REACTION_TYPES.forEach((type) => {
      reactionCounts[type] = { count: 0, userReacted: false };
    });

    if (row.reactions) {
      totalReactions = row.reactions.length;
      row.reactions.forEach((r: any) => {
        if (reactionCounts[r.reaction_type]) {
          reactionCounts[r.reaction_type].count += 1;
          if (r.session_id === sessionId) {
            reactionCounts[r.reaction_type].userReacted = true;
          }
        }
      });
    }

    let formattedReactions = Object.entries(reactionCounts)
      .map(([type, data]) => ({
        type: type as any,
        count: data.count,
        userReacted: data.userReacted,
      }))
      .filter(
        (r) =>
          r.count > 0 || r.userReacted || ["based", "vibes", "sus"].includes(r.type)
      );

    return {
      id: row.id,
      index: String(i + 1).padStart(3, "0"),
      authorId: row.profiles?.codename ? `@${row.profiles.codename}` : row.author_id,
      authorAvatar: row.profiles?.avatar_url,
      authorAuraDominant: row.profiles?.aura_dominant || "primary",
      timestamp: formatTimeAgo(row.created_at),
      auraColor: row.aura_color as AuraColor,
      type: row.type as "text" | "audio",
      content: row.content,
      duration: row.duration,
      reactions: formattedReactions,
      _totalReactions: totalReactions, // Temporary property for sorting
      isMine: row.session_id === sessionId,
      isPhantom: row.is_phantom,
      phantomExpiresAt: row.phantom_expires_at,
      isEncrypted: row.is_encrypted,
      decryptThreshold: row.decrypt_threshold,
      signalFlare: row.signal_flare || "none",
    };
  });

  // Sort by total reactions (Trending)
  stories.sort((a: any, b: any) => b._totalReactions - a._totalReactions);
  
  // Re-index after sorting and remove temporary property
  stories = stories.map((s, i) => {
    const { _totalReactions, ...cleanStory } = s as any;
    return { ...cleanStory, index: String(i + 1).padStart(3, "0") };
  });

  return (
    <div className="relative mx-auto flex w-full max-w-7xl gap-lg px-md py-lg">
      <div className="mx-auto w-full max-w-2xl">
        {/* Header */}
        <div className="mb-lg">
          <h1 className="font-headline-xl text-headline-lg-mobile font-bold tracking-tighter text-primary uppercase md:text-headline-xl">
            Explore
          </h1>
          <p className="mt-xs font-label-mono text-label-mono uppercase tracking-widest text-primary-fixed neon-text-glow">
            Discover // Trending // Unfiltered
          </p>
        </div>

        {/* Inline Composer */}
        <ComposerTrigger />

        {/* Trending Feed */}
        <RealtimeFeed initialStories={stories} currentSessionId={sessionId} />
      </div>
    </div>
  );
}
