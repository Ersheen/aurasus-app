"use client";

import { useState, useEffect, useMemo } from "react";
import { createProfileAction, checkCodenameAvailability } from "@/src/app/actions";
import { generateAvatarSvg } from "@/src/lib/avatarGenerator";

interface OnboardingModalProps {
  onComplete: (profile?: any) => void;
}

export default function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [codename, setCodename] = useState("");
  const [customName, setCustomName] = useState("");
  const [useCustomName, setUseCustomName] = useState(false);
  const [nameAvailable, setNameAvailable] = useState<boolean | null>(null);
  const [checkingName, setCheckingName] = useState(false);
  const [bio, setBio] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    const randomHex = Math.floor(Math.random() * 16777215).toString(16);
    setCodename(`anon_${randomHex}`);
  }, []);

  useEffect(() => {
    if (!useCustomName || !customName.trim()) {
      setNameAvailable(null);
      return;
    }
    const name = customName.toLowerCase().trim();
    if (!/^[a-z0-9_]{3,20}$/.test(name)) {
      setNameAvailable(null);
      return;
    }
    setCheckingName(true);
    const timeout = setTimeout(async () => {
      try {
        const available = await checkCodenameAvailability(name);
        setNameAvailable(available);
      } catch {
        setNameAvailable(null);
      } finally {
        setCheckingName(false);
      }
    }, 500);
    return () => clearTimeout(timeout);
  }, [customName, useCustomName]);

  const displayCodename = useCustomName ? customName || codename : codename;
  const avatarPreview = useMemo(() => generateAvatarSvg(displayCodename, 128), [displayCodename]);

  const handleComplete = async () => {
    const finalName = useCustomName ? customName.toLowerCase().trim() : codename;
    
    if (useCustomName) {
      if (!/^[a-z0-9_]{3,20}$/.test(finalName)) {
        setSetupError("Name must be 3-20 chars: lowercase letters, numbers, underscores only.");
        return;
      }
      if (nameAvailable === false) {
        setSetupError("That name is already taken!");
        return;
      }
    }

    setIsSubmitting(true);
    setSetupError(null);
    try {
      const formData = new FormData();
      formData.append("codename", finalName);
      formData.append("bio", bio.trim());
      // No avatar_url — server auto-generates one from the codename
      const newProfile = await createProfileAction(formData);
      onComplete(newProfile);
    } catch (error: any) {
      console.error(error);
      setSetupError(error.message || "Failed to create profile. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#131313]/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="glass-card w-[100%] max-w-[400px] p-6 sm:p-8 flex flex-col gap-5 onboarding-step shadow-2xl border border-brand-cyan/30 rounded-2xl relative overflow-hidden mx-auto my-auto">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-cyan/10 to-transparent pointer-events-none" />
        
        <h2 className="font-headline-xl text-3xl font-bold text-center text-[#e5e2e1] neon-text-glow relative z-10">
          Setup Profile
        </h2>
        
        <div className="flex flex-col gap-5 relative z-10">
          {/* Auto-generated avatar preview */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-brand-cyan/50">
              <img src={avatarPreview} alt="Your avatar" className="w-full h-full" />
            </div>
            <p className="text-[10px] font-label-mono text-white/30 uppercase tracking-wider">
              Auto-generated • unique to your name
            </p>
          </div>
          
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => { setUseCustomName(false); setSetupError(null); }}
                className={`flex-1 py-2 rounded text-xs font-label-mono uppercase tracking-wider transition-colors ${!useCustomName ? 'bg-brand-cyan/20 border border-brand-cyan text-brand-cyan' : 'bg-black/30 border border-white/10 text-white/50'}`}
              >
                Random Name
              </button>
              <button
                type="button"
                onClick={() => { setUseCustomName(true); setSetupError(null); }}
                className={`flex-1 py-2 rounded text-xs font-label-mono uppercase tracking-wider transition-colors ${useCustomName ? 'bg-brand-cyan/20 border border-brand-cyan text-brand-cyan' : 'bg-black/30 border border-white/10 text-white/50'}`}
              >
                Choose Name
              </button>
            </div>

            {!useCustomName ? (
              <div className="bg-black/30 border border-white/10 rounded px-4 py-2 text-sm font-label-mono text-brand-cyan/80">
                @{codename}
              </div>
            ) : (
              <div className="relative">
                <span className="absolute left-3 top-2 text-sm text-white/40">@</span>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20))}
                  maxLength={20}
                  placeholder="choose_your_name"
                  className="w-full bg-black/50 border border-white/10 rounded pl-7 pr-10 py-2 text-sm font-label-mono text-white outline-none focus:border-brand-cyan/50 transition-colors placeholder:text-white/20"
                />
                <span className="absolute right-3 top-2.5 text-xs">
                  {checkingName ? (
                    <span className="text-white/40 animate-pulse">...</span>
                  ) : customName.length >= 3 && nameAvailable === true ? (
                    <span className="text-green-400">✓</span>
                  ) : customName.length >= 3 && nameAvailable === false ? (
                    <span className="text-red-400">✗</span>
                  ) : null}
                </span>
                {customName.length > 0 && customName.length < 3 && (
                  <p className="text-[10px] text-white/30 mt-1 font-label-mono">Min 3 characters</p>
                )}
                {customName.length >= 3 && nameAvailable === false && (
                  <p className="text-[10px] text-red-400 mt-1 font-label-mono">Name taken</p>
                )}
              </div>
            )}
          </div>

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
            disabled={isSubmitting || (useCustomName && (customName.length < 3 || nameAvailable === false || checkingName))}
            className="btn-primary w-full py-3 font-bold glitch-hover disabled:opacity-50"
          >
            {isSubmitting ? "Initializing..." : "Complete Setup"}
          </button>
        </div>
      </div>
    </div>
  );
}