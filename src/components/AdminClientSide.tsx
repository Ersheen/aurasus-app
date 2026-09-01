"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  checkIsAdminAction,
  createAdminPostAction,
  adminDeleteStoryAction,
  getAllStoriesForAdmin,
  getAllProfilesForAdmin,
} from "@/src/app/actions";

export default function AdminClientSide() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [error, setError] = useState("");
  const [stories, setStories] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    checkAdmin();
  }, []);

  const checkAdmin = async () => {
    try {
      const isAdmin = await checkIsAdminAction();
      if (isAdmin) {
        setIsAuthenticated(true);
        loadData();
      } else {
        setError("Unauthorized: You do not have admin privileges.");
        setIsLoading(false);
      }
    } catch (e) {
      setError("Failed to check admin status.");
      setIsLoading(false);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setError("");
    try {
      const [storiesResult, profilesResult] = await Promise.all([
        getAllStoriesForAdmin(),
        getAllProfilesForAdmin(),
      ]);
      const errors: string[] = [];
      if (storiesResult.error) errors.push("Stories: " + storiesResult.error);
      if (profilesResult.error) errors.push("Profiles: " + profilesResult.error);
      if (errors.length > 0) setError(errors.join(" | "));
      setStories(storiesResult.data);
      setProfiles(profilesResult.data);
    } catch (err: any) {
      setError(err.message || "Failed to load data");
    } finally {
      setIsLoading(false);
    }
  };

  const handleBroadcast = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const formData = new FormData(e.currentTarget);
    const result = await createAdminPostAction(formData);
    if (result.success) {
      (e.target as HTMLFormElement).reset();
      await loadData();
    } else {
      setError(result.error || "Failed to broadcast");
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    if (!confirm("Are you sure you want to delete this story?")) return;
    setError("");
    const result = await adminDeleteStoryAction(storyId);
    if (result.success) {
      setStories((prev) => prev.filter((s) => s.id !== storyId));
    } else {
      setError(result.error || "Failed to delete story");
    }
  };

  const handleAdminProfileClick = (codename: string) => {
    router.push("/profile/" + codename);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#131313] grid place-items-center p-4">
        <div className="glass-card p-6 w-[100%] max-w-[420px] flex flex-col gap-5 mx-auto">
          <h1 className="font-headline-xl text-3xl font-bold neon-text-glow text-center text-[#e5e2e1]">
            ADMIN GATE
          </h1>
          {isLoading ? (
            <p className="text-brand-cyan font-label-mono text-center text-sm animate-pulse">Verifying privileges...</p>
          ) : (
            <p className="text-red-500 font-label-mono text-center text-sm">{error || "Access Denied"}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#131313] p-4 md:p-8 space-y-6">
      <h1 className="font-headline-xl text-headline-lg-mobile md:text-headline-xl font-bold neon-text-glow text-brand-cyan text-center md:text-left">
        ADMIN CONTROL PANEL
      </h1>

      {error && <p className="text-red-500 font-label-mono bg-red-500/10 p-4 rounded">{error}</p>}

      <section className="glass-card p-4 md:p-6 border-brand-cyan/30">
        <h2 className="text-xl text-brand-cyan mb-4 font-label-mono">Admin Composer</h2>
        <form onSubmit={handleBroadcast} className="space-y-4">
          <textarea
            name="content"
            rows={4}
            placeholder="Broadcast a message..."
            className="w-full p-3 md:p-4 bg-black/50 border border-white/10 rounded outline-none focus:border-brand-cyan/50 transition-colors resize-none text-sm md:text-base"
            required
          />
          <input 
            type="file" 
            name="image" 
            accept="image/*,video/*" 
            className="w-full text-sm text-white/70 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-label-mono file:bg-brand-cyan/20 file:text-brand-cyan hover:file:bg-brand-cyan/30"
          />
          <button
            type="submit"
            className="w-full md:w-auto px-6 py-2 bg-brand-cyan/20 hover:bg-brand-cyan/40 border border-brand-cyan/50 text-brand-cyan rounded font-label-mono transition-colors"
          >
            BROADCAST
          </button>
        </form>
      </section>

      {isLoading ? (
        <p className="text-center font-label-mono text-brand-cyan animate-pulse">Loading data...</p>
      ) : (
        <div className="flex flex-col lg:grid lg:grid-cols-2 gap-6">
          <section className="glass-card p-4 md:p-6">
            <h2 className="text-xl text-brand-cyan mb-4 font-label-mono">All Posts</h2>
            <div className="space-y-3 max-h-[400px] md:max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              {stories.map((story) => (
                <div key={story.id} className="p-3 md:p-4 bg-black/40 rounded border border-white/5 flex flex-col space-y-2 cursor-pointer hover:bg-brand-cyan/10 transition-colors" onClick={() => handleAdminProfileClick(story.is_admin_post ? "admin" : story.author_id.replace(/^@/, ""))}>
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-label-mono text-sm text-brand-cyan/80 break-all flex items-center gap-2">
                      {story.author_id}
                      {story.is_admin_post && (
                        <span className="px-2 py-0.5 bg-brand-cyan/20 text-brand-cyan border border-brand-cyan/40 rounded text-xs uppercase">ADMIN</span>
                      )}
                    </span>
                    <span className="text-xs text-white/40 shrink-0">
                      {new Date(story.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm break-words">
                    {story.content?.substring(0, 80)}
                    {story.content?.length > 80 ? "..." : ""}
                  </p>
                  {story.image_url && (
                    <div className="mt-2 text-brand-cyan text-xs flex items-center gap-1 opacity-70">
                      <span className="material-symbols-outlined text-[14px]">image</span>
                      Image attached
                    </div>
                  )}
                  <div className="flex justify-end pt-2 mt-auto">
                    <button
                      onClick={() => handleDeleteStory(story.id)}
                      className="px-3 py-1 bg-red-500/10 hover:bg-red-500/30 text-red-500 border border-red-500/30 rounded text-xs transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {stories.length === 0 && <p className="text-white/50 text-sm">No posts found.</p>}
            </div>
          </section>

          <section className="glass-card p-4 md:p-6">
            <h2 className="text-xl text-brand-cyan mb-4 font-label-mono">All Users</h2>
            <div className="space-y-3 max-h-[400px] md:max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              {profiles.map((profile) => (
                <div key={profile.id} className="p-3 md:p-4 bg-black/40 rounded border border-white/5 flex flex-col space-y-2 cursor-pointer hover:bg-brand-cyan/10 transition-colors" onClick={() => handleAdminProfileClick(profile.codename)}>
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-label-mono text-sm text-brand-cyan break-all flex items-center gap-2">
                      @{profile.codename}
                      {profile.is_admin && (
                        <span className="px-2 py-0.5 bg-brand-cyan/20 text-brand-cyan border border-brand-cyan/40 rounded text-xs uppercase">ADMIN</span>
                      )}
                    </span>
                    <span className="text-xs text-white/40 shrink-0">
                      Joined: {new Date(profile.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  {profile.bio && (
                    <p className="text-xs text-white/60 mt-1 break-words">{profile.bio}</p>
                  )}
                </div>
              ))}
              {profiles.length === 0 && <p className="text-white/50 text-sm">No users found.</p>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}