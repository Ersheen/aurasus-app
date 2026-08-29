"use server";

import { createClient } from "@/src/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { analyzeSentimentAndGetAura } from "@/src/lib/gemini";

import { createClient as _createSupabaseRaw } from "@supabase/supabase-js";
import { getAuthorHash } from "@/src/lib/authUtils";
import { checkRateLimit } from "@/src/lib/rateLimit";

function createSupabaseAdmin(url: string, key: string) {
  return _createSupabaseRaw(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY environment variable");
  }
  return createSupabaseAdmin(url, key);
}

// ============================================
// Profile Actions
// ============================================

export async function checkCodenameAvailability(codename: string) {
  const adminClient = getAdminClient();
  const { data } = await adminClient
    .from("profiles")
    .select("id")
    .eq("codename", codename.toLowerCase())
    .single();
  return !data; // true = available
}

export async function createProfileAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const codename = (formData.get("codename") as string).toLowerCase().trim();
  const bio = (formData.get("bio") as string) || "";
  const avatarUrl = formData.get("avatar_url") as string || null;

  // Validate codename format
  if (!/^[a-z0-9_]{3,20}$/.test(codename)) {
    throw new Error("Codename must be 3-20 chars, lowercase letters, numbers, underscores only.");
  }
  
  if (bio && bio.length > 60) {
    throw new Error("Bio must be 60 characters or less.");
  }

  const { error } = await supabase.from("profiles").insert({
    user_id: user.id,
    codename,
    bio,
    avatar_url: avatarUrl,
  });

  if (error) {
    if (error.code === "23505") throw new Error("Codename already taken!");
    throw new Error(error.message);
  }
}

// ============================================
// Identity Actions (Seed + Google Linking)
// ============================================

/** 
 * Look up a profile by its seed_hash.
 * Used when a user returns with the same seed phrase (same device or recovery).
 */
export async function lookupProfileBySeedHash(seedHash: string) {
  const adminClient = getAdminClient();
  const { data, error } = await adminClient
    .from("profiles")
    .select("id, codename, avatar_url, bio, aura_dominant, aura_spectrum, user_id")
    .eq("seed_hash", seedHash)
    .single();
  
  if (error || !data) return { profile: null };
  return { profile: data };
}

/**
 * Create a new profile with a seed_hash attached.
 * Called during onboarding when user chose anonymous with a seed.
 */
export async function createProfileWithSeedAction(formData: FormData) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const codename = (formData.get("codename") as string).toLowerCase().trim();
    const bio = (formData.get("bio") as string) || "";
    const avatarUrl = formData.get("avatar_url") as string || null;
    const seedHash = formData.get("seed_hash") as string || null;

    if (!/^[a-z0-9_]{3,20}$/.test(codename)) {
      return { success: false, error: "Codename must be 3-20 chars, lowercase letters, numbers, underscores only." };
    }
    
    if (bio && bio.length > 60) {
      return { success: false, error: "Bio must be 60 characters or less." };
    }

    const insertData: any = {
      user_id: user.id,
      codename,
      bio,
      avatar_url: avatarUrl,
    };
    if (seedHash) insertData.seed_hash = seedHash;

    const { error } = await supabase.from("profiles").insert(insertData);

    if (error) {
      if (error.code === "23505") return { success: false, error: "Codename already taken!" };
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "An unexpected error occurred." };
  }
}

/**
 * Link a Google email to the currently authenticated user's profile.
 */
export async function linkGoogleToProfileAction(googleEmail: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const adminClient = getAdminClient();
  const { data: existing } = await adminClient
    .from("profiles")
    .select("id")
    .eq("google_email", googleEmail)
    .single();

  if (existing) {
    const { data: currentProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (currentProfile && currentProfile.id === existing.id) {
      return { success: true };
    }
    throw new Error("This Google account is already linked to another AURASUS profile.");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ google_email: googleEmail, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  if (error) throw new Error("Failed to link Google: " + error.message);
  
  revalidatePath("/");
  return { success: true };
}

/**
 * Unlink Google from the current profile.
 */
export async function unlinkGoogleFromProfileAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("profiles")
    .update({ google_email: null, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  if (error) throw new Error("Failed to unlink Google: " + error.message);
  
  revalidatePath("/");
  return { success: true };
}

/**
 * Look up a profile by linked Google email.
 */
export async function lookupProfileByGoogleEmail(googleEmail: string) {
  const adminClient = getAdminClient();
  const { data, error } = await adminClient
    .from("profiles")
    .select("id, codename, avatar_url, bio, aura_dominant, aura_spectrum, user_id")
    .eq("google_email", googleEmail)
    .single();

  if (error || !data) return { profile: null };
  return { profile: data };
}

/**
 * Link an anonymous Supabase user to an existing profile.
 * Used when a seed phrase matches an existing profile but the
 * Supabase auth user is new (e.g. new anonymous session).
 */
export async function linkAnonymousUserToProfileAction(profileId: string, newUserId: string) {
  const adminClient = getAdminClient();
  const { error } = await adminClient
    .from("profiles")
    .update({ user_id: newUserId, updated_at: new Date().toISOString() })
    .eq("id", profileId);

  if (error) throw new Error("Failed to link profile to user session: " + error.message);
  return { success: true };
}

// ============================================
// Profile Actions (continued)
// ============================================

export async function updateProfileAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const bio = formData.get("bio") as string;
  const avatarUrl = formData.get("avatar_url") as string;
  
  if (bio && bio.length > 60) {
    throw new Error("Bio must be 60 characters or less.");
  }

  const updateData: Record<string, any> = { updated_at: new Date().toISOString() };
  if (bio !== null && bio !== undefined) updateData.bio = bio;
  if (avatarUrl) updateData.avatar_url = avatarUrl;

  const { error } = await supabase
    .from("profiles")
    .update(updateData)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);
  revalidatePath("/");
}

export async function uploadAvatarAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const file = formData.get("avatar") as File;
  if (!file || file.size === 0) throw new Error("No file provided");
  if (file.size > 2 * 1024 * 1024) throw new Error("File too large (max 2MB)");

  const ext = file.name.split(".").pop() || "png";
  const fileName = `${user.id}/avatar.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(fileName, file, { contentType: file.type, upsert: true });

  if (uploadError) throw new Error("Upload failed: " + uploadError.message);

  const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(fileName);
  
  // Update profile with new avatar URL
  await supabase
    .from("profiles")
    .update({ avatar_url: urlData.publicUrl, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  revalidatePath("/");
  return urlData.publicUrl;
}

// ============================================
// Follow Actions
// ============================================

export async function toggleFollowAction(targetCodename: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to follow.");

  // Get current user's profile ID
  const { data: currentUserProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!currentUserProfile) throw new Error("User profile not found.");

  // Get target user's profile ID
  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("codename", targetCodename)
    .single();

  if (!targetProfile) throw new Error("Target profile not found.");
  if (currentUserProfile.id === targetProfile.id) throw new Error("Cannot follow yourself");

  const { data: existing } = await supabase
    .from("follows")
    .select("id")
    .eq("follower_id", currentUserProfile.id)
    .eq("following_id", targetProfile.id)
    .single();

  if (existing) {
    // Unfollow
    await supabase.from("follows").delete().eq("id", existing.id);
  } else {
    // Follow
    await supabase.from("follows").insert({
      follower_id: currentUserProfile.id,
      following_id: targetProfile.id,
    });
  }

  revalidatePath(`/profile/${targetCodename}`);
  return !existing; // true = now following, false = unfollowed
}

// ============================================
// Story Actions (Enhanced)
// ============================================

export async function createStoryAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to post.");

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || "127.0.0.1";
  if (!checkRateLimit(ip)) {
    throw new Error("Rate limit exceeded. Please wait a moment.");
  }

  // Get user's profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, codename, avatar_url, aura_dominant")
    .eq("user_id", user.id)
    .single();

  const authorId = profile ? `@${profile.codename}` : `@anon_${Math.random().toString(16).substring(2, 6)}`;

  const type = formData.get("type") as string;
  const content = formData.get("content") as string;
  const isPhantom = formData.get("is_phantom") === "true";
  const phantomDuration = formData.get("phantom_duration") as string; // "1h", "6h", "24h"
  const isSealed = formData.get("is_sealed") === "true";
  const RevealThreshold = parseInt(formData.get("reveal_threshold") as string) || 10;

  const auraColor = await analyzeSentimentAndGetAura(content);

  // Calculate phantom expiry
  let phantomExpiresAt = null;
  if (isPhantom && phantomDuration) {
    const hours = parseInt(phantomDuration) || 24;
    phantomExpiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  }

  const authorHash = getAuthorHash(user.id);

  const { error } = await supabase.from("stories").insert({
    author_id: authorId,
    aura_color: auraColor,
    type,
    content,
    author_hash: authorHash,
    author_avatar: profile?.avatar_url || null,
    author_aura_dominant: profile?.aura_dominant || 'primary',
    is_phantom: isPhantom,
    phantom_expires_at: phantomExpiresAt,
    is_sealed: isSealed,
    reveal_threshold: isSealed ? RevealThreshold : null,
  });

  if (error) throw new Error(error.message);

  // Update aura spectrum on profile
  if (profile) {
    const { data: currentProfile } = await supabase
      .from("profiles")
      .select("aura_spectrum, aura_dominant")
      .eq("id", profile.id)
      .single();

    if (currentProfile) {
      const spectrum = currentProfile.aura_spectrum || { primary: 0, secondary: 0, tertiary: 0, error: 0, brand: 0 };
      spectrum[auraColor] = (spectrum[auraColor] || 0) + 1;

      // Find dominant aura
      const dominant = Object.entries(spectrum).sort(([,a]: any, [,b]: any) => b - a)[0][0];

      await supabase.from("profiles").update({
        aura_spectrum: spectrum,
        aura_dominant: dominant,
        last_post_date: new Date().toISOString().split('T')[0],
        updated_at: new Date().toISOString(),
      }).eq("id", profile.id);
    }
  }

  revalidatePath("/feed");
}

export async function deleteStoryAction(storyId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to delete.");

  // Verify ownership before bypassing RLS
  const authorHash = getAuthorHash(user.id);
  const { data: story, error: fetchError } = await supabase
    .from("stories")
    .select("id")
    .eq("id", storyId)
    .eq("author_hash", authorHash)
    .single();

  if (fetchError || !story) {
    throw new Error("Unauthorized to delete this story");
  }

  const adminSupabase = getAdminClient();

  // Delete reactions first (foreign key constraint)
  await adminSupabase.from("reactions").delete().eq("story_id", storyId);

  // Now delete the story
  const { error } = await adminSupabase.from("stories").delete().eq("id", storyId);
  if (error) throw new Error(error.message);

  revalidatePath("/feed");
  revalidatePath("/explore");
}

export async function toggleReactionAction(storyId: string, reactionType: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to react.");

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || "127.0.0.1";
  if (!checkRateLimit(ip)) {
    throw new Error("Rate limit exceeded. Please wait a moment.");
  }

  const reactorHash = getAuthorHash(user.id);
  const adminClient = getAdminClient();

  const { data: existing } = await adminClient
    .from("reactions")
    .select("id")
    .eq("story_id", storyId)
    .eq("reactor_hash", reactorHash)
    .eq("reaction_type", reactionType)
    .single();

  if (existing) {
    await adminClient.from("reactions").delete().eq("id", existing.id);
  } else {
    await adminClient.from("reactions").insert({
      story_id: storyId,
      reactor_hash: reactorHash,
      reaction_type: reactionType,
    });
  }

  revalidatePath("/feed");
}

export async function createVoiceStoryAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to post.");

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || "127.0.0.1";
  if (!checkRateLimit(ip)) {
    throw new Error("Rate limit exceeded. Please wait a moment.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, codename, avatar_url, aura_dominant")
    .eq("user_id", user.id)
    .single();

  const authorId = profile ? `@${profile.codename}` : `@anon_${Math.random().toString(16).substring(2, 6)}`;
  const authorHash = getAuthorHash(user.id);

  const audioFile = formData.get("audio") as File;
  const duration = formData.get("duration") as string;

  if (!audioFile || audioFile.size === 0) throw new Error("No audio data received.");

  const fileName = `${user.id}/${Date.now()}.webm`;
  const fileBuffer = Buffer.from(await audioFile.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from("voice-stories")
    .upload(fileName, fileBuffer, { contentType: audioFile.type || "audio/webm", upsert: false });

  if (uploadError) throw new Error("Failed to upload audio: " + uploadError.message);

  const { data: urlData } = supabase.storage.from("voice-stories").getPublicUrl(fileName);

  const { error } = await supabase.from("stories").insert({
    author_id: authorId,
    aura_color: "brand",
    type: "audio",
    content: urlData.publicUrl,
    duration,
    author_hash: authorHash,
    author_avatar: profile?.avatar_url || null,
    author_aura_dominant: profile?.aura_dominant || 'primary',
  });

  if (error) throw new Error(error.message);
  revalidatePath("/feed");
}

// ============================================
// Admin Actions
// ============================================

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("user_id", user.id)
    .single();

  if (!profile?.is_admin) {
    throw new Error("Unauthorized: Admin access required.");
  }

  return user.id;
}

export async function checkIsAdminAction() {
  try {
    await requireAdmin();
    return true;
  } catch (e) {
    return false;
  }
}

export async function createAdminPostAction(formData: FormData): Promise<{ success: boolean; error?: string }> {
  try {
    const adminUserId = await requireAdmin();

    const adminSupabase = getAdminClient();

    const content = formData.get("content") as string;
    if (!content?.trim()) return { success: false, error: "Content is required" };

    const authorId = "@ADMIN";

    // If there's an image, we handle it
    const imageFile = formData.get("image") as File;
    let imageUrl = null;

    if (imageFile && imageFile.size > 0) {
      const fileName = `${Date.now()}_${imageFile.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      const fileBuffer = Buffer.from(await imageFile.arrayBuffer());
      const { error: uploadError } = await adminSupabase.storage
        .from("admin-uploads")
        .upload(fileName, fileBuffer, { 
          contentType: imageFile.type,
          upsert: false 
        });

      if (uploadError) return { success: false, error: "Image upload failed: " + uploadError.message };
      const { data: urlData } = adminSupabase.storage.from("admin-uploads").getPublicUrl(fileName);
      imageUrl = urlData.publicUrl;
    }

    const authorHash = getAuthorHash(adminUserId);

    const { data: newStory, error } = await adminSupabase.from("stories").insert({
      author_id: authorId,
      aura_color: "brand",
      type: "text",
      content,
      author_hash: authorHash,
      is_admin_post: true,
      signal_flare: "supernova",
      image_url: imageUrl,
    }).select("id").single();

    if (error) return { success: false, error: "Failed to create post: " + error.message };

    // Log audit (non-blocking)
    await adminSupabase.from("admin_audit_log").insert({
      actor_id: adminUserId,
      action: "BROADCAST",
      target_id: newStory.id,
    }).then(() => {});

    revalidatePath("/feed");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message || "Unknown error during broadcast" };
  }
}

export async function adminDeleteStoryAction(storyId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const adminUserId = await requireAdmin();

    const supabase = getAdminClient();

    // Delete reactions first (foreign key constraint)
    const { error: reactionsError } = await supabase.from("reactions").delete().eq("story_id", storyId);
    if (reactionsError) return { success: false, error: "Failed to delete reactions: " + reactionsError.message };

    // Delete the story
    const { error } = await supabase.from("stories").delete().eq("id", storyId);
    if (error) return { success: false, error: "Failed to delete story: " + error.message };

    // Log audit (non-blocking)
    await supabase.from("admin_audit_log").insert({
      actor_id: adminUserId,
      action: "DELETE_STORY",
      target_id: storyId,
    }).then(() => {});

    revalidatePath("/feed");
    revalidatePath("/explore");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message || "Unknown error during admin delete" };
  }
}

export async function acknowledgePostAction(storyId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated.");

  const reactorHash = getAuthorHash(user.id);
  const adminClient = getAdminClient();

  // Check if already acknowledged
  const { data: existing } = await adminClient
    .from("reactions")
    .select("id")
    .eq("story_id", storyId)
    .eq("reactor_hash", reactorHash)
    .eq("reaction_type", "acknowledged")
    .single();

  if (existing) {
    // Already acknowledged, remove it
    const { error } = await adminClient.from("reactions").delete().eq("id", existing.id);
    if (error) throw new Error("Failed to remove acknowledgment: " + error.message);
  } else {
    // Add acknowledgment
    const { error } = await adminClient.from("reactions").insert({
      story_id: storyId,
      reactor_hash: reactorHash,
      reaction_type: "acknowledged",
    });
    if (error) throw new Error("Failed to acknowledge: " + error.message);
  }

  revalidatePath("/feed");
}

export async function getAllStoriesForAdmin(): Promise<{ data: any[]; error?: string }> {
  try {
    await requireAdmin();
    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from("stories")
      .select(`
        id,
        author_id,
        content,
        type,
        created_at,
        is_admin_post,
        is_phantom,
        is_sealed,
        image_url
      `)
      .order("created_at", { ascending: false });

    if (error) return { data: [], error: error.message };
    return { data: data || [] };
  } catch (e: any) {
    return { data: [], error: e.message || "Failed to load stories" };
  }
}

export async function getAllProfilesForAdmin(): Promise<{ data: any[]; error?: string }> {
  try {
    await requireAdmin();
    const adminSupabase = getAdminClient();
    
    const { data, error } = await adminSupabase
      .from("profiles")
      .select("id, codename, avatar_url, bio, created_at, user_id")
      .order("created_at", { ascending: false });

    if (error) return { data: [], error: error.message };
    return { data: data || [] };
  } catch (e: any) {
    return { data: [], error: e.message || "Failed to load profiles" };
  }
}

export async function addCommentAction(storyId: string, content: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to comment.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("codename, avatar_url")
    .eq("user_id", user.id)
    .single();

  const authorId = profile ? `@${profile.codename}` : `@anon_${Math.random().toString(16).substring(2, 6)}`;
  const authorHash = getAuthorHash(user.id);

  const { error } = await supabase.from("comments").insert({
    story_id: storyId,
    author_id: authorId,
    author_hash: authorHash,
    author_avatar: profile?.avatar_url || null,
    content: content.trim()
  });

  if (error) throw new Error(error.message);
  revalidatePath("/");
}
