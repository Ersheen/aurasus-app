"use server";

import { createClient } from "@/src/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { analyzeSentimentAndGetAura } from "@/src/lib/gemini";

import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

// ============================================
// Profile Actions
// ============================================

export async function checkCodenameAvailability(codename: string) {
  const supabase = await createClient();
  const { data } = await supabase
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

export async function updateProfileAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const bio = formData.get("bio") as string;
  const avatarUrl = formData.get("avatar_url") as string;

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

export async function toggleFollowAction(targetUserId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  if (user.id === targetUserId) throw new Error("Cannot follow yourself");

  const { data: existing } = await supabase
    .from("follows")
    .select("id")
    .eq("follower_id", user.id)
    .eq("following_id", targetUserId)
    .single();

  if (existing) {
    await supabase.from("follows").delete().eq("id", existing.id);
  } else {
    await supabase.from("follows").insert({
      follower_id: user.id,
      following_id: targetUserId,
    });
  }

  revalidatePath("/");
  return !existing; // true = now following, false = unfollowed
}

// ============================================
// Story Actions (Enhanced)
// ============================================

export async function createStoryAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to post.");

  // Get user's profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, codename")
    .eq("user_id", user.id)
    .single();

  const authorId = profile ? `@${profile.codename}` : `@anon_${Math.random().toString(16).substring(2, 6)}`;

  const type = formData.get("type") as string;
  const content = formData.get("content") as string;
  const isPhantom = formData.get("is_phantom") === "true";
  const phantomDuration = formData.get("phantom_duration") as string; // "1h", "6h", "24h"
  const isEncrypted = formData.get("is_encrypted") === "true";
  const decryptThreshold = parseInt(formData.get("decrypt_threshold") as string) || 10;

  const auraColor = await analyzeSentimentAndGetAura(content);

  // Calculate phantom expiry
  let phantomExpiresAt = null;
  if (isPhantom && phantomDuration) {
    const hours = parseInt(phantomDuration) || 24;
    phantomExpiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  }

  const { error } = await supabase.from("stories").insert({
    author_id: authorId,
    aura_color: auraColor,
    type,
    content,
    session_id: user.id,
    profile_id: profile?.id || null,
    is_phantom: isPhantom,
    phantom_expires_at: phantomExpiresAt,
    is_encrypted: isEncrypted,
    decrypt_threshold: isEncrypted ? decryptThreshold : null,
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

export async function toggleReactionAction(storyId: string, reactionType: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to react.");

  const { data: existing } = await supabase
    .from("reactions")
    .select("id")
    .eq("story_id", storyId)
    .eq("session_id", user.id)
    .eq("reaction_type", reactionType)
    .single();

  if (existing) {
    await supabase.from("reactions").delete().eq("id", existing.id);
  } else {
    await supabase.from("reactions").insert({
      story_id: storyId,
      session_id: user.id,
      reaction_type: reactionType,
    });
  }

  revalidatePath("/feed");
}

export async function createVoiceStoryAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated to post.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, codename")
    .eq("user_id", user.id)
    .single();

  const authorId = profile ? `@${profile.codename}` : `@anon_${Math.random().toString(16).substring(2, 6)}`;

  const audioFile = formData.get("audio") as File;
  const duration = formData.get("duration") as string;

  if (!audioFile || audioFile.size === 0) throw new Error("No audio data received.");

  const fileName = `${user.id}/${Date.now()}.webm`;
  const { error: uploadError } = await supabase.storage
    .from("voice-stories")
    .upload(fileName, audioFile, { contentType: audioFile.type || "audio/webm", upsert: false });

  if (uploadError) throw new Error("Failed to upload: " + uploadError.message);

  const { data: urlData } = supabase.storage.from("voice-stories").getPublicUrl(fileName);

  const { error } = await supabase.from("stories").insert({
    author_id: authorId,
    aura_color: "brand",
    type: "audio",
    content: urlData.publicUrl,
    duration,
    session_id: user.id,
    profile_id: profile?.id || null,
  });

  if (error) throw new Error(error.message);
  revalidatePath("/feed");
}

// ============================================
// Admin Actions
// ============================================

export async function verifyAdminPassword(password: string) {
  return password === process.env.ADMIN_SECRET;
}

export async function createAdminPostAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const content = formData.get("content") as string;
  if (!content?.trim()) throw new Error("Content is required");

  const authorId = "@ADMIN";

  // If there's an image, we handle it
  const imageFile = formData.get("image") as File;
  let imageUrl = null;

  if (imageFile && imageFile.size > 0) {
    const adminSupabase = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const fileName = `${Date.now()}_${imageFile.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const { error: uploadError } = await adminSupabase.storage
      .from("admin-uploads")
      .upload(fileName, imageFile, { upsert: false });
    
    if (uploadError) throw new Error("Image upload failed: " + uploadError.message);
    const { data: urlData } = adminSupabase.storage.from("admin-uploads").getPublicUrl(fileName);
    imageUrl = urlData.publicUrl;
  }

  const { error } = await supabase.from("stories").insert({
    author_id: authorId,
    aura_color: "brand",
    type: "text",
    content,
    session_id: user.id,
    profile_id: null,
    is_admin_post: true,
    signal_flare: "supernova",
    image_url: imageUrl,
  });

  if (error) throw new Error(error.message);
  revalidatePath("/feed");
}

export async function deleteStoryAction(storyId: string) {
  // We MUST use the service role key to bypass RLS for admin deletions
  const supabase = createSupabaseAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  // Delete reactions first (foreign key constraint)
  await supabase.from("reactions").delete().eq("story_id", storyId);
  
  // Delete the story
  const { error } = await supabase.from("stories").delete().eq("id", storyId);
  if (error) throw new Error(error.message);
  
  revalidatePath("/feed");
}

export async function acknowledgePostAction(storyId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Must be authenticated.");

  // Check if already acknowledged
  const { data: existing } = await supabase
    .from("reactions")
    .select("id")
    .eq("story_id", storyId)
    .eq("session_id", user.id)
    .eq("reaction_type", "acknowledged")
    .single();

  if (existing) {
    // Already acknowledged, remove it
    await supabase.from("reactions").delete().eq("id", existing.id);
  } else {
    // Add acknowledgment
    await supabase.from("reactions").insert({
      story_id: storyId,
      session_id: user.id,
      reaction_type: "acknowledged",
    });
  }

  revalidatePath("/feed");
}

export async function getAllStoriesForAdmin() {
  const supabase = await createClient();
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
      is_encrypted,
      image_url,
      profiles:profile_id ( codename )
    `)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data || [];
}

export async function getAllProfilesForAdmin() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, codename, avatar_url, bio, created_at, user_id")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data || [];
}

