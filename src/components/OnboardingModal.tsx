"use client";

import { useState, useEffect } from "react";
import AvatarUpload from "./AvatarUpload";
import { checkCodenameAvailability, createProfileAction } from "@/src/app/actions";

interface OnboardingModalProps {
  onComplete: () => void;
}

export default function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [step, setStep] = useState(1);
  const [codename, setCodename] = useState("");
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bio, setBio] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    if (codename.length < 3) {
      setIsAvailable(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsChecking(true);
      try {
        const available = await checkCodenameAvailability(codename);
        setIsAvailable(available);
      } catch (e) {
        setIsAvailable(false);
      } finally {
        setIsChecking(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [codename]);

  const isValidFormat = /^[a-z0-9_]{3,20}$/.test(codename);

  const handleComplete = async () => {
    setIsSubmitting(true);
    setSetupError(null);
    try {
      const formData = new FormData();
      formData.append("codename", codename);
      formData.append("bio", bio);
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
          {step === 1 ? "Initialize Identity" : "Customize Profile"}
        </h2>
        
        {step === 1 && (
          <div className="flex flex-col gap-4 relative z-10">
            <div className="flex flex-col gap-2">
              <label className="font-label-mono text-sm text-brand-cyan uppercase">Codename</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">@</span>
                <input
                  type="text"
                  value={codename}
                  onChange={(e) => setCodename(e.target.value.toLowerCase())}
                  className="w-full bg-surface-container border border-surface-container-highest rounded-lg py-3 pl-8 pr-10 text-on-surface focus:outline-none focus:border-brand-cyan transition-colors font-body-md"
                  placeholder="cyber_punk_99"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {isChecking && <span className="material-symbols-outlined animate-spin text-brand-cyan">sync</span>}
                  {!isChecking && isAvailable === true && isValidFormat && <span className="material-symbols-outlined text-[#bcff00]">check_circle</span>}
                  {!isChecking && isAvailable === false && codename.length >= 3 && <span className="material-symbols-outlined text-red-500">cancel</span>}
                </div>
              </div>
              <p className="text-xs text-on-surface-variant font-label-data mt-1">
                3-20 lowercase letters, numbers, or underscores
              </p>
            </div>
            <button
              disabled={!isAvailable || !isValidFormat || isChecking}
              onClick={() => setStep(2)}
              className="btn-primary mt-4 py-3 font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed glitch-hover"
            >
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-6 relative z-10">
            <AvatarUpload 
              currentAvatarUrl={avatarUrl} 
              codename={codename} 
              onUpload={(url) => setAvatarUrl(url)} 
            />
            
            <div className="flex flex-col gap-2">
              <label className="font-label-mono text-sm text-brand-cyan uppercase">Bio</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={160}
                className="w-full bg-surface-container border border-surface-container-highest rounded-lg p-3 text-on-surface focus:outline-none focus:border-brand-cyan transition-colors resize-none h-24 font-body-md"
                placeholder="Declare your intent..."
              />
              <div className="text-right text-xs text-on-surface-variant font-label-data">
                {bio.length}/160
              </div>
            </div>

            <div className="flex flex-col gap-2 mt-2">
              {setupError && (
                <div className="text-error text-xs font-label-mono bg-error/10 p-2 rounded text-center">
                  {setupError}
                </div>
              )}
              <div className="flex gap-4">
                <button 
                  onClick={() => setStep(1)} 
                  className="btn-secondary flex-1 py-3"
                >
                  Back
                </button>
                <button 
                  onClick={handleComplete} 
                  disabled={isSubmitting}
                  className="btn-primary flex-1 py-3 font-bold glitch-hover disabled:opacity-50"
                >
                  {isSubmitting ? "Initializing..." : "Complete Setup"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
