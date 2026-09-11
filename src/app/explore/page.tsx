import { createClient } from "@/src/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { Story, AuraColor } from "@/src/components/StoryCard";
import RealtimeFeed from "@/src/components/RealtimeFeed";
import ComposerTrigger from "@/src/components/ComposerTrigger";
import { getAuthorHash } from "@/src/lib/authUtils";
import { fetchCommentsByStoryIds } from "@/src/app/actions";
import Link from "next/link";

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

export default async function ExplorePage(props: { searchParams: Promise<{ genre?: string }> }) {
  const searchParams = await props.searchParams;
  const currentGenre = searchParams.genre || "All";
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const authorHash = user ? getAuthorHash(user.id) : null;

  // Fetch viewer's age/NSFW preferences
  let viewerIsUnderAge = false;
  let viewerShowNsfw = true;
  if (user) {
    try {
      const adminClient = createAdminClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
      const { data: viewerProfile } = await adminClient
        .from("profiles")
        .select("is_under_age, show_nsfw")
        .eq("user_id", user.id)
        .single();
      viewerIsUnderAge = viewerProfile?.is_under_age ?? false;
      viewerShowNsfw = viewerProfile?.show_nsfw ?? true;
    } catch {
      // Not logged in or no profile
    }
  }

  const { data: dbStories } = await supabase
    .from("stories")
    .select(`
      id, author_id, aura_color, type, content, duration, created_at, author_hash,
      author_avatar, author_aura_dominant,
      is_sealed, reveal_threshold, signal_flare, is_admin_post, image_url, is_nsfw,
      reactions ( reaction_type, reactor_hash )
    `)
    .order("created_at", { ascending: false });

  // Server-side NSFW filtering
  const filteredDbStories = (dbStories || []).filter((row: any) => {
    if (row.is_nsfw && viewerIsUnderAge) return false;
    if (row.is_nsfw && !viewerShowNsfw && !viewerIsUnderAge) return false;
    return true;
  });

  const stories: Story[] = filteredDbStories
    .map((row: any, i: number) => {
      const reactionCounts: Record<string, { count: number; userReacted: boolean }> = {};
      ["based", "emotional_damage", "vibes", "l", "w", "sus", "acknowledged"].forEach((type) => {
        reactionCounts[type] = { count: 0, userReacted: false };
      });

      let totalReactions = 0;
      if (row.reactions) {
        totalReactions = row.reactions.length;
        row.reactions.forEach((r: any) => {
          if (reactionCounts[r.reaction_type]) {
            reactionCounts[r.reaction_type].count += 1;
            if (r.reactor_hash === authorHash) {
              reactionCounts[r.reaction_type].userReacted = true;
            }
          }
        });
      }

      const formattedReactions = Object.entries(reactionCounts)
        .map(([type, data]) => ({
          type: type as any,
          count: data.count,
          userReacted: data.userReacted,
        }))
        .filter((r) => r.count > 0 || r.userReacted || ["based", "vibes", "sus"].includes(r.type));

      return {
        id: row.id,
        index: String(i + 1).padStart(3, "0"),
        authorId: row.author_id,
        authorAvatar: row.author_avatar,
        authorAuraDominant: row.author_aura_dominant || "primary",
        timestamp: formatTimeAgo(row.created_at),
        auraColor: row.aura_color as AuraColor,
        type: row.type as "text" | "audio",
        content: row.content,
        duration: row.duration,
        reactions: formattedReactions,
        _totalReactions: totalReactions,
        isMine: row.author_hash === authorHash,
        isSealed: row.is_sealed,
        RevealThreshold: row.reveal_threshold,
        signalFlare: row.signal_flare || "none",
        isAdminPost: row.is_admin_post || false,
        imageUrl: row.image_url || null,
        comments: [],
        isNsfw: row.is_nsfw || false,
        viewerIsUnderAge,
        viewerShowNsfw,
      };
    });

  stories.sort((a: any, b: any) => b._totalReactions - a._totalReactions);
  
  let finalStories = stories.map((s, i) => {
    const { _totalReactions, ...cleanStory } = s as any;
    return { ...cleanStory, index: String(i + 1).padStart(3, "0") };
  });

  // Filter by genre
  if (currentGenre !== "All") {
    const genreMap: Record<string, string[]> = {
      "Hype": ["primary"],
      "Confessions": ["secondary"],
      "Rant": ["error"],
      "Secrets": ["brand"],
      "Chill": ["tertiary"]
    };
    const mappedAura = genreMap[currentGenre];
    if (mappedAura) {
      finalStories = finalStories.filter(s => mappedAura.includes(s.auraColor));
    }
  }

  // Fetch comments separately using admin client
  try {
    const storyIds = finalStories.map(s => s.id);
    const commentsByStory = await fetchCommentsByStoryIds(storyIds);
    for (const story of finalStories) {
      story.comments = commentsByStory[story.id] || [];
    }
  } catch (err) {
    console.error("[explore] comments fetch error:", err);
  }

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

        {/* Genre Filters */}
        <div className="my-md flex items-center gap-sm overflow-x-auto pb-2 scrollbar-hide">
          {["All", "Hype", "Confessions", "Rant", "Secrets", "Chill"].map((genre) => (
            <Link
              href={genre === "All" ? "/explore" : `/explore?genre=${genre}`}
              key={genre}
              className={`flex-shrink-0 rounded-full border px-4 py-1.5 font-label-mono text-sm uppercase transition-colors ${
                currentGenre === genre
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-outline-variant/30 text-on-surface-variant hover:border-primary/50 hover:text-primary"
              }`}
            >
              {genre}
            </Link>
          ))}
        </div>

        {/* Trending Feed */}
        <RealtimeFeed key={currentGenre} initialStories={finalStories} currentSessionHash={authorHash} viewerIsUnderAge={viewerIsUnderAge} viewerShowNsfw={viewerShowNsfw} />
      </div>
    </div>
  );
}
