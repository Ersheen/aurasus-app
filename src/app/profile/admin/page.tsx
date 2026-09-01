import { createClient } from "@/src/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import StoryCard, { Story, AuraColor } from "@/src/components/StoryCard";
import { getAuthorHash } from "@/src/lib/authUtils";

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

export default async function AdminProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const authorHash = user ? getAuthorHash(user.id) : null;

  // Use admin client to get all admin posts regardless of RLS
  let adminStories: Story[] = [];

  try {
    const adminClient = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: dbStories } = await adminClient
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
        is_phantom,
        phantom_expires_at,
        is_sealed,
        reveal_threshold,
        signal_flare,
        is_admin_post,
        image_url,
        reactions (
          reaction_type,
          reactor_hash
        )
      `)
      .eq("is_admin_post", true)
      .order("created_at", { ascending: false });

    const ALL_REACTION_TYPES = ["based", "emotional_damage", "vibes", "l", "w", "sus", "acknowledged"];

    adminStories = (dbStories || [])
      .filter((row: any) => {
        if (row.is_phantom && row.phantom_expires_at) {
          return new Date(row.phantom_expires_at) > new Date();
        }
        return true;
      })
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
            (r) => r.count > 0 || r.userReacted || ["based", "vibes", "sus"].includes(r.type)
          );

        return {
          id: row.id,
          index: String(i + 1).padStart(3, "0"),
          authorId: "@admin",
          authorAuraDominant: "brand",
          timestamp: formatTimeAgo(row.created_at),
          auraColor: "brand" as AuraColor,
          type: row.type as "text" | "audio",
          content: row.content,
          duration: row.duration,
          reactions: formattedReactions,
          isMine: row.author_hash === authorHash,
          isPhantom: row.is_phantom,
          phantomExpiresAt: row.phantom_expires_at,
          isSealed: row.is_sealed,
          RevealThreshold: row.reveal_threshold,
          signalFlare: row.signal_flare || "none",
          isAdminPost: true,
          imageUrl: row.image_url || null,
          comments: [],
        };
      });
  } catch (err) {
    console.error("Failed to load admin posts:", err);
  }

  // Get total admin post count
  const totalPosts = adminStories.length;

  return (
    <div className="min-h-screen bg-[#131313] text-[#e5e2e1] p-4 md:p-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-6 md:gap-8">
        
        {/* Admin Profile Header - Anonymous & Cool */}
        <div className="glass-card p-6 md:p-8 rounded-3xl relative overflow-hidden flex flex-col items-center text-center border border-brand-cyan/30">
          {/* Animated background */}
          <div className="absolute inset-0 bg-gradient-to-b from-brand-cyan/10 via-transparent to-brand-purple/5 pointer-events-none" />
          <div className="absolute inset-0 opacity-5 pointer-events-none" />

          {/* Anonymous Avatar - Glowing Shield */}
          <div className="mb-6 relative">
            <div className="w-28 h-28 md:w-32 md:h-32 rounded-full bg-gradient-to-br from-brand-cyan to-brand-purple flex items-center justify-center border-4 border-[#131313] shadow-[0_0_40px_rgba(0,240,255,0.4)] animate-pulse">
              <span className="material-symbols-outlined text-5xl md:text-6xl text-[#131313]">shield</span>
            </div>
            <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#bcff00] flex items-center justify-center border-2 border-[#131313]">
              <span className="material-symbols-outlined text-sm text-[#131313]">verified</span>
            </div>
          </div>
          
          <h1 className="font-headline-xl text-3xl md:text-4xl font-bold mb-2 neon-text-glow">
            ADMIN
          </h1>
          
          <div className="flex items-center gap-2 mb-4">
            <div className="h-2 w-2 rounded-full bg-brand-cyan animate-pulse" />
            <span className="font-label-mono text-xs uppercase tracking-widest text-brand-cyan/80">
              System Operator // Identity Classified
            </span>
            <div className="h-2 w-2 rounded-full bg-brand-cyan animate-pulse" />
          </div>

          <p className="font-body-md text-on-surface-variant text-sm md:text-base mb-6 max-w-md">
            Official broadcasts and system announcements. 
            <br className="hidden md:block" />
            All posts are verified and authenticated.
          </p>

          <div className="flex gap-6 md:gap-8 font-label-mono">
            <div className="flex flex-col items-center">
              <span className="text-xl md:text-2xl font-bold text-brand-cyan">{totalPosts}</span>
              <span className="text-[10px] md:text-xs uppercase text-on-surface-variant">Broadcasts</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-xl md:text-2xl font-bold text-brand-purple">MAX</span>
              <span className="text-[10px] md:text-xs uppercase text-on-surface-variant">Clearance</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-xl md:text-2xl font-bold text-[#bcff00]">∞</span>
              <span className="text-[10px] md:text-xs uppercase text-on-surface-variant">Uptime</span>
            </div>
          </div>
        </div>

        {/* Admin Posts Section */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-lg text-lg md:text-xl text-brand-cyan uppercase flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">broadcast_on_personal</span>
              System Broadcasts
            </h2>
            <span className="font-label-data text-label-data text-on-surface-variant text-xs md:text-sm">
              {totalPosts} {totalPosts === 1 ? "broadcast" : "broadcasts"}
            </span>
          </div>
          
          {adminStories.length === 0 ? (
            <div className="glass-card p-8 rounded-2xl border border-surface-container-highest text-center">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-2 block">radio</span>
              <p className="font-body-md text-on-surface-variant">
                No broadcasts yet. The admin channel is quiet.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {adminStories.map((story) => (
                <StoryCard key={story.id} story={story} />
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}