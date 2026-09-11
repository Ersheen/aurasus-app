import { createClient } from "@/src/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import FollowButton from "@/src/components/FollowButton";
import AuraSpectrum from "@/src/components/AuraSpectrum";
import StoryCard, { Story, AuraColor } from "@/src/components/StoryCard";
import { getAuthorHash } from "@/src/lib/authUtils";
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

export default async function ProfilePage({ params }: { params: Promise<{ codename: string }> }) {
  const resolvedParams = await params;
  const codename = resolvedParams.codename;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const sessionId = user?.id;

  // Fetch profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("codename", codename)
    .single();

  if (!profile) {
    return notFound();
  }

  const authorHash = user ? getAuthorHash(user.id) : null;

  // Fetch current user's profile to get their profile ID for follows check + NSFW prefs
  // Use admin client because user_id is REVOKE'd from anon/authenticated roles
  let currentUserProfile = null;
  let viewerIsUnderAge = false;
  let viewerShowNsfw = true;
  if (user) {
    try {
      const adminClient = createAdminClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
      const { data: myProfile } = await adminClient
        .from("profiles")
        .select("id, is_under_age, show_nsfw")
        .eq("user_id", user.id)
        .single();
      currentUserProfile = myProfile;
      viewerIsUnderAge = myProfile?.is_under_age ?? false;
      viewerShowNsfw = myProfile?.show_nsfw ?? true;
    } catch {
      // Profile may not exist yet
    }
  }

  // Fetch stats and stories concurrently
  const [
    { count: followerCount },
    { count: followingCount },
    { count: storiesCount },
    { data: followData },
    { data: dbStories }
  ] = await Promise.all([
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", profile.id),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", profile.id),
    supabase.from("stories").select("*", { count: "exact", head: true }).eq("author_id", `@${profile.codename}`),
    currentUserProfile ? supabase.from("follows").select("id").eq("follower_id", currentUserProfile.id).eq("following_id", profile.id).single() : Promise.resolve({ data: null }),
    supabase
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
      .eq("author_id", `@${profile.codename}`)
      .order("created_at", { ascending: false })
  ]);

  const isFollowing = !!followData;
  const isOwnProfile = user?.id === profile.user_id;

  // Fetch AuraScore
  const { data: scoreData } = await supabase
    .from("user_scores")
    .select("aura_score")
    .eq("latest_alias", `@${profile.codename}`)
    .single();
  const auraScore = scoreData?.aura_score || 0;

  // Format stories for StoryCard
  const ALL_REACTION_TYPES = ["based", "emotional_damage", "vibes", "l", "w", "sus", "acknowledged"];

  // Server-side NSFW filtering
  const filteredDbStories = (dbStories || []).filter((row: any) => {
    if (row.is_nsfw && viewerIsUnderAge) return false;
    if (row.is_nsfw && !viewerShowNsfw && !viewerIsUnderAge) return false;
    return true;
  });

  const stories: Story[] = filteredDbStories
    .map((row: any, i: number) => {
      const reactionCounts: Record<string, { count: number; userReacted: boolean }> = {};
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

      const formattedReactions = Object.entries(reactionCounts)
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
    console.error("[profile] comments fetch error:", err);
  }

  return (
    <div className="min-h-screen bg-[#131313] text-[#e5e2e1] px-3 py-4 md:px-8 md:py-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-4 md:gap-8">
        
        {/* Profile Header */}
        <div className="glass-card p-5 md:p-8 rounded-3xl relative overflow-hidden flex flex-col items-center text-center border border-brand-cyan/20">
          <div className="absolute inset-0 bg-gradient-to-b from-brand-cyan/5 to-transparent pointer-events-none" />
          
          <div className={`mb-6 p-2 rounded-full aura-ring aura-ring-${profile.aura_dominant || "primary"}`}>
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.codename} className="w-24 h-24 md:w-32 md:h-32 rounded-full object-cover border-4 border-[#131313]" />
            ) : (
              <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-gradient-to-br from-brand-cyan to-brand-purple flex items-center justify-center text-3xl md:text-4xl font-headline-xl text-[#131313] font-bold">
                {profile.codename.substring(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          
          <h1 className="font-headline-xl text-2xl md:text-4xl font-bold mb-2 neon-text-glow break-all">@{profile.codename}</h1>
          
          {profile.bio && (
            <p className="font-body-md text-on-surface-variant mb-6 text-center mx-auto break-words px-4">{profile.bio}</p>
          )}

          <div className="flex gap-4 md:gap-8 mb-6 md:mb-8 font-label-mono flex-wrap justify-center">
            <div className="flex flex-col items-center">
              <span className="text-2xl font-bold text-brand-cyan">{storiesCount || 0}</span>
              <span className="text-xs uppercase text-on-surface-variant">Stories</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-2xl font-bold text-brand-purple">{followerCount || 0}</span>
              <span className="text-xs uppercase text-on-surface-variant">Stalkers</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-2xl font-bold text-[#bcff00]">{followingCount || 0}</span>
              <span className="text-xs uppercase text-on-surface-variant">Stalking</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-2xl font-bold text-[#ffb4ab] neon-text-glow">{auraScore}</span>
              <span className="text-xs uppercase text-on-surface-variant">AuraScore</span>
            </div>
          </div>

          {!isOwnProfile && user && (
            <FollowButton 
              targetCodename={profile.codename} 
              initialIsFollowing={isFollowing} 
              followerCount={followerCount || 0} 
            />
          )}
        </div>


        {/* User's Posts */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-lg text-xl text-brand-cyan uppercase">
              {isOwnProfile ? "Your Stories" : `@${profile.codename}'s Stories`}
            </h2>
            <span className="font-label-data text-label-data text-on-surface-variant">
              {stories.length} {stories.length === 1 ? "post" : "posts"}
            </span>
          </div>
          
          {stories.length === 0 ? (
            <div className="glass-card p-8 rounded-2xl border border-surface-container-highest text-center">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-2 block">edit_note</span>
              <p className="font-body-md text-on-surface-variant">
                {isOwnProfile ? "You haven't posted anything yet. Go to the feed and share your first story!" : "No stories yet."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-md">
              {stories.map((story) => (
                <StoryCard key={story.id} story={story} />
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
