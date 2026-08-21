"use client";

import { useState, useEffect } from "react";
import AvatarUpload from "./AvatarUpload";
import { createProfileAction } from "@/src/app/actions";

interface OnboardingModalProps {
  onComplete: () => void;
}

export default function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [codename, setCodename] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    // Auto-generate a random codename when the modal mounts
    const randomHex = Math.floor(Math.random() * 16777215).toString(16);
    setCodename(`anon_${randomHex}`);
  }, []);

  const handleComplete = async () => {
    setIsSubmitting(true);
    setSetupError(null);
    try {
      const formData = new FormData();
      formData.append("codename", codename);
      formData.append("bio", bio.trim());
      if (avatarUrl) formData.append("avatar_url", avatarUrl);
      await createProfileAction(formData);
      onComplete();
    } catch (error: any) {
      console.error(error);
      setSetupError(error.message || "Failed to create profile. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#131313]/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="glass-card w-[100%] max-w-[400px] min-h-[400px] p-6 sm:p-8 flex flex-col gap-6 onboarding-step shadow-2xl border border-brand-cyan/30 rounded-2xl relative overflow-hidden mx-auto my-auto">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-cyan/10 to-transparent pointer-events-none" />
        
        <h2 className="font-headline-xl text-3xl font-bold text-center text-[#e5e2e1] neon-text-glow relative z-10">
          Setup Profile
        </h2>
        
        <div className="flex flex-col gap-6 relative z-10">
          <AvatarUpload 
            currentAvatarUrl={avatarUrl} 
            codename={codename} 
            onUpload={(url) => setAvatarUrl(url)} 
          />
          
          <div className="flex flex-col gap-2 mt-2">
            <div className="relative">
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 60))}
                maxLength={60}
                placeholder="One-liner bio (optional)"
                className="w-full bg-black/50 border border-white/10 rounded px-4 py-2 text-sm font-label-mono text-white outline-none focus:border-brand-cyan/50 transition-colors placeholder:text-white/30"
              />
              <span className="absolute right-2 top-2 text-xs font-label-data text-white/30">
                {bio.length}/60
              </span>
            </div>

            {setupError && (
              <div className="text-error text-xs font-label-mono bg-error/10 p-2 rounded text-center">
                {setupError}
              </div>
            )}
            <button 
              onClick={handleComplete} 
              disabled={isSubmitting}
              className="btn-primary w-full py-3 font-bold glitch-hover disabled:opacity-50"
            >
              {isSubmitting ? "Initializing..." : "Complete Setup"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
