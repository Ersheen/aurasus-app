import StoryCard, { Story, AuraColor } from "@/src/components/StoryCard";
import ComposerTrigger from "@/src/components/ComposerTrigger";
import RealtimeFeed from "@/src/components/RealtimeFeed";
import { getAuthorHash } from "@/src/lib/authUtils";
import { createClient } from "@/src/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { fetchCommentsByStoryIds } from "@/src/app/actions";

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

export default async function FeedPage() {
  const supabase = await createClient();

  let user: { id: string } | null = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data?.user;
  } catch (err) {
    console.error("[feed] getUser error:", err);
  }
  const authorHash = user ? getAuthorHash(user.id) : null;

  // Use admin client for profiles query because user_id is REVOKE'd from
  // anon/authenticated roles (RLS migration), so PostgREST blocks .eq("user_id")
  let profileAvatar: string | null = null;
  let viewerIsUnderAge = false;
  let viewerShowNsfw = true;
  if (user) {
    try {
      const adminClient = createAdminClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
      const { data: profile } = await adminClient
        .from("profiles")
        .select("avatar_url, is_under_age, show_nsfw")
        .eq("user_id", user.id)
        .single();
      profileAvatar = profile?.avatar_url || null;
      viewerIsUnderAge = profile?.is_under_age ?? false;
      viewerShowNsfw = profile?.show_nsfw ?? true;
    } catch (err) {
      console.error("[feed] profile lookup error:", err);
    }
  }

  let dbStories: any[] = [];
  try {
    const query = supabase
      .from("stories")
      .select(`
        id,
        author_id,
        aura_color,
        type,
        content,
        duration,
        created_at,
        author_hash,
        author_avatar,
        author_aura_dominant,
        is_sealed,
        reveal_threshold,
        signal_flare,
        is_admin_post,
        image_url,
        is_nsfw,
        reactions (
          reaction_type,
          reactor_hash
        )
      `)
      .order("created_at", { ascending: false });

    const result = await query;
    dbStories = result.data || [];
    if (result.error) {
      console.error("[feed] stories query error:", result.error);
    }
  } catch (err) {
    console.error("[feed] stories fetch error:", err);
  }

  // Server-side NSFW filtering: hide NSFW from underage users entirely
  const filteredStories = (dbStories || []).filter((row: any) => {
    if (row.is_nsfw && viewerIsUnderAge) return false;
    if (row.is_nsfw && !viewerShowNsfw && !viewerIsUnderAge) return false;
    return true;
  });

  // Build stories array
  const stories: Story[] = filteredStories
    .map((row: any, i: number) => {
    const reactionCounts: Record<string, { count: number; userReacted: boolean }> = {};
    const ALL_REACTION_TYPES = ["based", "emotional_damage", "vibes", "l", "w", "sus", "acknowledged"];

    ALL_REACTION_TYPES.forEach((type) => {
      reactionCounts[type] = { count: 0, userReacted: false };
    });

    if (row.reactions) {
      row.reactions.forEach((r: any) => {
        if (reactionCounts[r.reaction_type]) {
          reactionCounts[r.reaction_type].count += 1;
          if (r.reactor_hash === authorHash) {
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
      authorId: row.author_id,
      authorAvatar: row.author_avatar,
      authorAuraDominant: row.author_aura_dominant || "primary",
      timestamp: formatTimeAgo(row.created_at),
      auraColor: row.aura_color as AuraColor,
      type: row.type as "text" | "audio",
      content: row.content,
      duration: row.duration,
      reactions: formattedReactions,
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

  // Fetch comments separately using admin client (bypasses RLS + no FK needed)
  try {
    const storyIds = stories.map(s => s.id);
    const commentsByStory = await fetchCommentsByStoryIds(storyIds);
    for (const story of stories) {
      story.comments = commentsByStory[story.id] || [];
    }
  } catch (err) {
    console.error("[feed] comments fetch error:", err);
  }

  return (
    <div className="relative mx-auto flex w-full max-w-7xl gap-lg px-md py-lg">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-lg">
          <h1 className="font-headline-xl text-headline-lg-mobile font-bold tracking-tighter text-primary uppercase md:text-headline-xl">
            Feed
          </h1>
          <p className="mt-xs font-label-mono text-label-mono uppercase tracking-widest text-primary-fixed neon-text-glow">
            Anonymous // Sealed // Real-time
          </p>
        </div>

        <ComposerTrigger />

        <RealtimeFeed initialStories={stories} currentSessionHash={authorHash} viewerIsUnderAge={viewerIsUnderAge} viewerShowNsfw={viewerShowNsfw} />
      </div>

      <aside className="sticky top-24 hidden h-fit w-72 space-y-md xl:block">
        <div className="glass-card p-md">
          <h3 className="mb-sm flex items-center justify-between border-b border-outline-variant/50 pb-sm font-label-mono text-label-mono uppercase text-on-surface">
            Trending Auras
            <span className="material-symbols-outlined animate-pulse text-sm text-primary-fixed">
              local_fire_department
            </span>
          </h3>
          <ul className="space-y-sm">
            {[...stories]
              .sort((a, b) => {
                const aReacts = a.reactions.reduce((sum, r) => sum + r.count, 0);
                const bReacts = b.reactions.reduce((sum, r) => sum + r.count, 0);
                return bReacts - aReacts;
              })
              .slice(0, 3)
              .map((story, i) => {
                const colors = ["secondary-container", "tertiary-fixed", "primary-fixed"];
                const color = colors[i % colors.length];
                const reactionCount = story.reactions.reduce((sum, r) => sum + r.count, 0);

                return (
                  <li key={story.id}>
                    <a
                      href={`#story-${story.id}`}
                      className={`group flex items-center gap-sm border-l-2 border-transparent p-sm transition-colors hover:border-${color} hover:bg-surface-container-highest`}
                    >
                      <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-${color} bg-${color}/20 font-label-data text-label-data text-${color}`}>
                        {i + 1}
                      </div>
                      <div className={`flex-1 truncate font-label-mono text-label-mono text-on-surface transition-colors group-hover:text-${color}`} title={story.content || "Audio Broadcast"}>
                        {story.content || "Audio Broadcast"}
                      </div>
                      <div className="shrink-0 font-label-data text-label-data text-on-surface-variant flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">favorite</span>
                        {reactionCount}
                      </div>
                    </a>
                  </li>
                );
              })}
          </ul>
        </div>

        <div className="p-sm text-center font-label-data text-label-data text-on-surface-variant/50">
          System Active // Node 042 // SecLevel: Max
        </div>
      </aside>
    </div>
  );
}
