"use client";

import { useState, useEffect } from "react";
import {
  verifyAdminPassword,
  createAdminPostAction,
  deleteStoryAction,
  getAllStoriesForAdmin,
  getAllProfilesForAdmin,
} from "@/src/app/actions";

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [error, setError] = useState("");
  const [stories, setStories] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [fetchedStories, fetchedProfiles] = await Promise.all([
        getAllStoriesForAdmin(),
        getAllProfilesForAdmin(),
      ]);
      setStories(fetchedStories);
      setProfiles(fetchedProfiles);
    } catch (err: any) {
      setError(err.message || "Failed to load data");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const isValid = await verifyAdminPassword(password);
    if (isValid) {
      setIsAuthenticated(true);
    } else {
      setError("Invalid password");
    }
  };

  const handleBroadcast = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    try {
      await createAdminPostAction(formData);
      (e.target as HTMLFormElement).reset();
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to broadcast");
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    if (!confirm("Are you sure you want to delete this story?")) return;
    try {
      await deleteStoryAction(storyId);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to delete story");
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#131313] grid place-items-center p-4">
        <form onSubmit={handleLogin} className="glass-card p-8 w-[100%] max-w-[400px] flex flex-col gap-6 mx-auto">
          <h1 className="font-headline-xl text-3xl font-bold neon-text-glow text-center text-[#e5e2e1]">
            ADMIN GATE
          </h1>
          {error && <p className="text-red-500 font-label-mono text-center text-sm">{error}</p>}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter Admin Password"
            className="w-full p-4 bg-surface-container border border-surface-container-highest text-white rounded-lg font-body-md outline-none focus:border-brand-cyan transition-colors"
          />
          <button
            type="submit"
            className="btn-primary w-full py-4 font-bold tracking-wider glitch-hover"
          >
            ENTER
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#131313] p-8 text-white space-y-12">
      <h1 className="font-headline-xl neon-text-glow text-brand-cyan mb-8 text-center">
        ADMIN CONTROL PANEL
      </h1>

      {error && <p className="text-red-500 font-label-mono bg-red-500/10 p-4 rounded">{error}</p>}

      <section className="glass-card p-6 border-brand-cyan/30">
        <h2 className="text-xl text-brand-cyan mb-4 font-label-mono">Admin Composer</h2>
        <form onSubmit={handleBroadcast} className="space-y-4">
          <textarea
            name="content"
            rows={4}
            placeholder="Broadcast a message..."
            className="w-full p-4 bg-black/50 border border-white/10 rounded outline-none focus:border-brand-cyan/50 transition-colors resize-none"
            required
          />
          <input 
            type="file" 
            name="image" 
            accept="image/*" 
            className="w-full text-sm text-white/70 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-label-mono file:bg-brand-cyan/20 file:text-brand-cyan hover:file:bg-brand-cyan/30"
          />
          <button
            type="submit"
            className="px-6 py-2 bg-brand-cyan/20 hover:bg-brand-cyan/40 border border-brand-cyan/50 text-brand-cyan rounded font-label-mono transition-colors"
          >
            BROADCAST
          </button>
        </form>
      </section>

      {isLoading ? (
        <p className="text-center font-label-mono text-brand-cyan animate-pulse">Loading data...</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <section className="glass-card p-6">
            <h2 className="text-xl text-brand-cyan mb-4 font-label-mono">All Posts</h2>
            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              {stories.map((story) => (
                <div key={story.id} className="p-4 bg-black/40 rounded border border-white/5 flex flex-col space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="font-label-mono text-sm text-brand-cyan/80">
                      {story.author_id}
                    </span>
                    <span className="text-xs text-white/40">
                      {new Date(story.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm break-words">
                    {story.content?.substring(0, 60)}
                    {story.content?.length > 60 ? "..." : ""}
                  </p>
                  <div className="flex justify-end pt-2">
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

          <section className="glass-card p-6">
            <h2 className="text-xl text-brand-cyan mb-4 font-label-mono">All Users</h2>
            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              {profiles.map((profile) => (
                <div key={profile.id} className="p-4 bg-black/40 rounded border border-white/5 flex flex-col space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="font-label-mono text-sm text-brand-cyan">
                      @{profile.codename}
                    </span>
                    <span className="text-xs text-white/40">
                      Joined: {new Date(profile.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  {profile.bio && (
                    <p className="text-xs text-white/60 mt-1">{profile.bio}</p>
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
