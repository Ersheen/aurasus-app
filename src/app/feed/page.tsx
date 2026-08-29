import Link from "next/link";
import { useState } from "react";
import StoryCard, { Story, AuraColor } from "@/src/components/StoryCard";
import ComposerTrigger from "@/src/components/ComposerTrigger";
import RealtimeFeed from "@/src/components/RealtimeFeed";
import { uploadAvatarAction } from "@/src/app/actions";
import { getAuthorHash } from "@/src/lib/authUtils";
import { createClient } from "@/src/lib/supabase/server";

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

function AvatarUploadSection({ avatarUrl, onUpload }: { avatarUrl: string | null; onUpload: (url: string) => void }) {
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert("File too large (max 2MB)");
      return;
    }

    // Preview
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);

    // Upload
    const formData = new FormData();
    formData.append("avatar", file);
    try {
      const url = await uploadAvatarAction(formData);
      onUpload(url);
      URL.revokeObjectURL(objectUrl);
    } catch (err: any) {
      alert(err.message || "Upload failed");
      URL.revokeObjectURL(objectUrl);
    }
  };

  return (
    <div className="mb-md flex items-center gap-md p-md glass-card border-brand-cyan/20">
      <div className="relative">
        {preview ? (
          <img src={preview} alt="Preview" className="h-16 w-16 rounded-full object-cover" />
        ) : avatarUrl ? (
          <img src={avatarUrl} alt="Avatar" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-2xl font-headline-xl text-[#131313] font-bold">
            Anon
          </div>
        )}
        <label className="absolute bottom-0 right-0 cursor-pointer">
          <span className="material-symbols-outlined text-primary bg-background px-2 rounded-full text-sm">camera_alt</span>
          <input type="file" accept="image/*" onChange={handleFileSelect} className="sr-only" />
        </label>
      </div>
      <div className="flex-1">
        <p className="font-label-mono text-label-mono text-primary uppercase mb-1">Profile Picture</p>
        <p className="font-label-data text-label-data text-on-surface-variant text-sm">Click to upload (max 2MB)</p>
      </div>
    </div>
  );
}

export default async function FeedPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const authorHash = user ? getAuthorHash(user.id) : null;

  // Fetch user profile for avatar
  let profileAvatar: string | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("user_id", user.id)
      .single();
    profileAvatar = profile?.avatar_url || null;
  }

  // Fetch stories and their nested reactions
  const { data: dbStories } = await supabase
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
      ),
      comments (
        id,
        author_id,
        content,
        created_at
      )
    `)
    .order("created_at", { ascending: false });

  const stories: Story[] = (dbStories || [])
    .filter((row: any) => {
      if (row.is_phantom && row.phantom_expires_at) {
        return new Date(row.phantom_expires_at) > new Date();
      }
      return true;
    })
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
      isPhantom: row.is_phantom,
      phantomExpiresAt: row.phantom_expires_at,
      isSealed: row.is_sealed,
      RevealThreshold: row.reveal_threshold,
      signalFlare: row.signal_flare || "none",
      isAdminPost: row.is_admin_post || false,
      imageUrl: row.image_url || null,
      comments: row.comments || [],
    };
  });

  const handleAvatarUploaded = (url: string) => {
    // Force page reload to show new avatar
    window.location.reload();
  };

  return (
    <div className="relative mx-auto flex w-full max-w-7xl gap-lg px-md py-lg">
      <div className="scanline-bar hidden lg:block" />

      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-lg">
          <h1 className="font-headline-xl text-headline-lg-mobile font-bold tracking-tighter text-primary uppercase md:text-headline-xl">
            Feed
          </h1>
          <p className="mt-xs font-label-mono text-label-mono uppercase tracking-widest text-primary-fixed neon-text-glow">
            Anonymous // Sealed // Real-time
          </p>
        </div>

        {user && <AvatarUploadSection avatarUrl={profileAvatar} onUpload={handleAvatarUploaded} />}

        <ComposerTrigger />

        <RealtimeFeed initialStories={stories} currentSessionHash={authorHash} />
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