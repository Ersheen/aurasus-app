"use server";

import { createClient } from "@/src/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { analyzeSentimentAndGetAura } from "@/src/lib/gemini";
import { generateAvatarDataUrl } from "@/src/lib/avatarGenerator";

import { getAdminClient } from "@/src/lib/supabase/admin";
import { getAuthorHash } from "@/src/lib/authUtils";
import { checkRateLimit } from "@/src/lib/rateLimit";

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

/**
 * Fetch a user's profile by their auth user_id using the admin client.
 * Called from AuthProvider (client component) so the admin key stays server-side.
 */
export async function fetchProfileAction(userId: string) {
  try {
    const admin = getAdminClient();

    const { data, error } = await admin
      .from("profiles")
      .select("id, codename, avatar_url, bio, aura_dominant, aura_spectrum, google_email, is_under_age, show_nsfw")
      .eq("user_id", userId)
      .single();

    if (error || !data) {
      // If google_email column doesn't exist (42703), retry without it
      if (error?.code === "42703" || error?.code === "PGRST204" || error?.message?.includes("google_email")) {
        const { data: data2, error: error2 } = await admin
          .from("profiles")
          .select("id, codename, avatar_url, bio, aura_dominant, aura_spectrum, is_under_age, show_nsfw")
          .eq("user_id", userId)
          .single();
        if (error2 || !data2) return null;
        return {
          id: data2.id,
          codename: data2.codename,
          avatarUrl: data2.avatar_url,
          bio: data2.bio,
          auraDominant: data2.aura_dominant,
          auraSpectrum: data2.aura_spectrum || {},
          userId,
          googleEmail: null,
          isUnderAge: data2.is_under_age ?? false,
          showNsfw: data2.show_nsfw ?? true,
        };
      }
      return null;
    }

    return {
      id: data.id,
      codename: data.codename,
      avatarUrl: data.avatar_url,
      bio: data.bio,
      auraDominant: data.aura_dominant,
      auraSpectrum: data.aura_spectrum || {},
      userId,
      googleEmail: data.google_email || null,
      isUnderAge: data.is_under_age ?? false,
      showNsfw: data.show_nsfw ?? true,
    };
  } catch (err) {
    console.error("fetchProfileAction failed:", err);
    return null;
  }
}

export async function createProfileAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const codename = (formData.get("codename") as string).toLowerCase().trim();
  const bio = (formData.get("bio") as string) || "";
  const avatarUrl = formData.get("avatar_url") as string || generateAvatarDataUrl(codename);
  const dateOfBirth = formData.get("date_of_birth") as string || null;

  // Validate codename format
  if (!/^[a-z0-9_]{3,20}$/.test(codename)) {
    throw new Error("Codename must be 3-20 chars, lowercase letters, numbers, underscores only.");
  }
  
  if (bio && bio.length > 60) {
    throw new Error("Bio must be 60 characters or less.");
  }

  // Validate and compute age from DOB
  let isUnderAge = false;
  if (dateOfBirth) {
    const dob = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    if (age < 13) {
      throw new Error("You must be at least 13 years old to use AURASUS.");
    }
    isUnderAge = age < 18;
  }

  // Use admin client because user_id is RLS-revoked for insert by
  // anon/authenticated roles in some configurations.
  const adminClientInsert = getAdminClient();
  const { error } = await adminClientInsert.from("profiles").insert({
    user_id: user.id,
    codename,
    bio,
    avatar_url: avatarUrl,
    date_of_birth: dateOfBirth || null,
    is_under_age: isUnderAge,
    show_nsfw: !isUnderAge,
  });

  if (error) {
    if (error.code === "23505") throw new Error("Codename already taken!");
    throw new Error(error.message);
  }

  // Return the newly created profile so the client doesn't need to re-fetch
  const { data: newProfile } = await adminClientInsert
    .from("profiles")
    .select("id, codename, avatar_url, bio, aura_dominant, aura_spectrum, user_id, is_under_age, show_nsfw")
    .eq("user_id", user.id)
    .single();

  return newProfile || null;
}

// ============================================
// Profile Actions (continued)
// ============================================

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
    // Use admin client to check current profile (user_id is RLS-revoked)
    const adminClientCheck = getAdminClient();
    const { data: currentProfile } = await adminClientCheck
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (currentProfile && currentProfile.id === existing.id) {
      return { success: true };
    }
    throw new Error("This Google account is already linked to another AURASUS profile.");
  }

  // Use admin client to update (user_id is RLS-revoked)
  const adminClientUpdate = getAdminClient();
  const { error } = await adminClientUpdate
    .from("profiles")
    .update({ google_email: googleEmail, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  if (error) throw new Error("Failed to link Google: " + error.message);
  
  revalidatePath("/");
  return { success: true };
}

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

  // Use admin client because user_id is RLS-revoked
  const adminClientUpdate2 = getAdminClient();
  const { error } = await adminClientUpdate2
    .from("profiles")
    .update(updateData)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);
  revalidatePath("/");
}

export async function updateNsfwPreferenceAction(showNsfw: boolean) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Only 18+ users can toggle NSFW visibility
  const adminClientNsfw = getAdminClient();
  const { data: profile } = await adminClientNsfw
    .from("profiles")
    .select("is_under_age")
    .eq("user_id", user.id)
    .single();

  if (profile?.is_under_age) {
    throw new Error("Under-age accounts cannot enable NSFW content.");
  }

  const { error } = await adminClientNsfw
    .from("profiles")
    .update({ show_nsfw: showNsfw, updated_at: new Date().toISOString() })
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

  // Use admin client for storage upload to bypass any RLS issues
  const adminClient = getAdminClient();

  // Convert File to ArrayBuffer for admin client upload
  const fileBuffer = await file.arrayBuffer();

  const { error: uploadError } = await adminClient.storage
    .from("avatars")
    .upload(fileName, fileBuffer, { contentType: file.type, upsert: true });

  if (uploadError) throw new Error("Upload failed: " + uploadError.message);

  const { data: urlData } = adminClient.storage.from("avatars").getPublicUrl(fileName);
  
  // Update profile with new avatar URL using admin client
  const { error: updateError } = await adminClient
    .from("profiles")
    .update({ avatar_url: urlData.publicUrl, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  if (updateError) throw new Error("Failed to update profile: " + updateError.message);

  return urlData.publicUrl;
}

// ============================================
// Follow Actions
// ============================================

export async function toggleFollowAction(targetCodename: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to follow.");

  // Use admin client for ALL operations because the follows RLS policy
  // does a subquery on profiles.user_id which is REVOKE'd from anon/authenticated
  const admin = getAdminClient();

  // Get current user's profile ID
  const { data: currentUserProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!currentUserProfile) throw new Error("User profile not found.");

  // Get target user's profile ID
  const { data: targetProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("codename", targetCodename)
    .single();

  if (!targetProfile) throw new Error("Target profile not found.");
  if (currentUserProfile.id === targetProfile.id) throw new Error("Cannot follow yourself");

  const { data: existing } = await admin
    .from("follows")
    .select("id")
    .eq("follower_id", currentUserProfile.id)
    .eq("following_id", targetProfile.id)
    .single();

  if (existing) {
    // Unfollow
    await admin.from("follows").delete().eq("id", existing.id);
  } else {
    // Follow
    await admin.from("follows").insert({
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

  // Get user's profile (admin client — user_id is RLS-revoked)
  const adminClientStory = getAdminClient();
  const { data: profile } = await adminClientStory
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
  const isNsfw = formData.get("is_nsfw") === "true";

  // Enforce: under-age users cannot mark posts as NSFW
  if (isNsfw && profile) {
    const { data: fullProfile } = await adminClientStory
      .from("profiles")
      .select("is_under_age")
      .eq("id", profile.id)
      .single();
    if (fullProfile?.is_under_age) {
      throw new Error("You must be 18 or older to mark content as NSFW.");
    }
  }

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
    is_nsfw: isNsfw,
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

  const adminClientAudio = getAdminClient();
  const { data: profile } = await adminClientAudio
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

  const adminClientAdmin = getAdminClient();
  const { data: profile } = await adminClientAdmin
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

  const adminClientComment = getAdminClient();
  const { data: profile } = await adminClientComment
    .from("profiles")
    .select("codename, avatar_url")
    .eq("user_id", user.id)
    .single();

  const authorId = profile ? `@${profile.codename}` : `@anon_${Math.random().toString(16).substring(2, 6)}`;
  const authorHash = getAuthorHash(user.id);

  const { data: newComment, error } = await supabase.from("comments").insert({
    story_id: storyId,
    author_id: authorId,
    author_hash: authorHash,
    author_avatar: profile?.avatar_url || null,
    content: content.trim()
  }).select("id, author_id, author_avatar, content, created_at")
    .single();

  if (error) throw new Error(error.message);

  // Return the real comment so the client can replace the optimistic placeholder
  return {
    id: newComment.id,
    author_id: newComment.author_id,
    author_avatar: newComment.author_avatar || null,
    content: newComment.content,
    created_at: newComment.created_at,
  };
}

/**
 * Fetch comments for multiple stories using admin client (bypasses RLS).
 * The comments table may not have proper FK constraints, so we query directly.
 */
export async function fetchCommentsByStoryIds(storyIds: string[]) {
  if (!storyIds.length) return {};
  const adminClientComments = getAdminClient();
  const { data, error } = await adminClientComments
    .from("comments")
    .select("id, story_id, author_id, author_avatar, content, created_at")
    .in("story_id", storyIds)
    .order("created_at", { ascending: true });

  if (error || !data) {
    console.error("[fetchCommentsByStoryIds] error:", error);
    return {};
  }

  // Group by story_id
  const grouped: Record<string, any[]> = {};
  for (const row of data) {
    if (!grouped[row.story_id]) grouped[row.story_id] = [];
    grouped[row.story_id].push({
      id: row.id,
      author_id: row.author_id,
      author_avatar: row.author_avatar || null,
      content: row.content,
      created_at: row.created_at,
    });
  }
  return grouped;
}

// ============================================
// Anonymous → Google Account Migration
// ============================================

export async function migrateAnonymousDataAction(oldUserId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  if (user.is_anonymous) throw new Error("New user is still anonymous");

  const admin = getAdminClient();

  // 1. Get the old anonymous profile
  const { data: oldProfile } = await admin
    .from("profiles")
    .select("id, codename, bio, avatar_url, aura_dominant, aura_spectrum")
    .eq("user_id", oldUserId)
    .single();

  if (!oldProfile) {
    // No old profile to migrate — new Google user signs up fresh
    return { migrated: false };
  }

  // 2. Check if the Google user already has a profile
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  const newHash = getAuthorHash(user.id);
  const oldHash = getAuthorHash(oldUserId);

  if (existingProfile) {
    // Google user already has a profile — merge stories into it
    await admin
      .from("stories")
      .update({
        author_id: `@${oldProfile.codename}`,
        author_hash: newHash,
      })
      .eq("author_hash", oldHash);

    await admin
      .from("reactions")
      .update({ reactor_hash: newHash })
      .eq("reactor_hash", oldHash);

    // Delete the old anonymous profile
    await admin.from("profiles").delete().eq("user_id", oldUserId);

    return { migrated: true, codename: oldProfile.codename };
  }

  // 3. Google user has no profile — transfer the old profile
  await admin
    .from("profiles")
    .update({ user_id: user.id, updated_at: new Date().toISOString() })
    .eq("user_id", oldUserId);

  // Update stories author_hash
  await admin
    .from("stories")
    .update({ author_hash: newHash })
    .eq("author_hash", oldHash);

  // Update reactions reactor_hash
  await admin
    .from("reactions")
    .update({ reactor_hash: newHash })
    .eq("reactor_hash", oldHash);

  return { migrated: true, codename: oldProfile.codename };
}
