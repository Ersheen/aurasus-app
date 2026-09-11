"use client";

import { useState, useEffect, useMemo } from "react";
import { createProfileAction, checkCodenameAvailability } from "@/src/app/actions";
import { generateAvatarSvg } from "@/src/lib/avatarGenerator";

interface OnboardingModalProps {
  onComplete: (profile?: any) => void;
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

function getDaysInMonth(month: number, year: number) {
  return new Date(year, month + 1, 0).getDate();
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

  // Birthday state
  const [birthMonth, setBirthMonth] = useState<number | "">("");
  const [birthDay, setBirthDay] = useState<number | "">("");
  const [birthYear, setBirthYear] = useState<number | "">("");
  const [ageError, setAgeError] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();
  const maxDays = birthMonth !== "" && birthYear !== "" ? getDaysInMonth(birthMonth, birthYear) : 31;

  // Validate age when birthday changes
  useEffect(() => {
    if (birthMonth === "" || birthDay === "" || birthYear === "") {
      setAgeError(null);
      return;
    }
    const dob = new Date(birthYear, birthMonth, birthDay);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    if (age < 13) {
      setAgeError("You must be at least 13 years old to use AURASUS.");
    } else {
      setAgeError(null);
    }
  }, [birthMonth, birthDay, birthYear]);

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

    // Validate birthday is provided
    if (birthMonth === "" || birthDay === "" || birthYear === "") {
      setSetupError("Please enter your date of birth.");
      return;
    }
    if (ageError) {
      setSetupError(ageError);
      return;
    }

    setIsSubmitting(true);
    setSetupError(null);
    try {
      // Format as YYYY-MM-DD for the date column
      const dateOfBirth = `${birthYear}-${String(birthMonth + 1).padStart(2, "0")}-${String(birthDay).padStart(2, "0")}`;
      const formData = new FormData();
      formData.append("codename", finalName);
      formData.append("bio", bio.trim());
      formData.append("date_of_birth", dateOfBirth);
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

          {/* Birthday Picker */}
          <div className="flex flex-col gap-2">
            <label className="font-label-mono text-label-mono uppercase text-white/60 text-xs tracking-wider">
              Date of Birth
            </label>
            <div className="flex gap-2">
              {/* Month */}
              <select
                value={birthMonth}
                onChange={(e) => {
                  const val = e.target.value === "" ? "" : Number(e.target.value);
                  setBirthMonth(val);
                  setBirthDay("");
                }}
                className="flex-1 bg-black/50 border border-white/10 rounded px-2 py-2 text-sm font-label-mono text-white outline-none focus:border-brand-cyan/50 transition-colors appearance-none cursor-pointer"
              >
                <option value="" className="bg-[#131313]">Month</option>
                {MONTHS.map((m, i) => (
                  <option key={i} value={i} className="bg-[#131313]">{m}</option>
                ))}
              </select>
              {/* Day */}
              <select
                value={birthDay}
                onChange={(e) => setBirthDay(e.target.value === "" ? "" : Number(e.target.value))}
                className="w-16 bg-black/50 border border-white/10 rounded px-2 py-2 text-sm font-label-mono text-white outline-none focus:border-brand-cyan/50 transition-colors appearance-none cursor-pointer"
              >
                <option value="" className="bg-[#131313]">Day</option>
                {Array.from({ length: maxDays }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d} className="bg-[#131313]">{d}</option>
                ))}
              </select>
              {/* Year */}
              <select
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value === "" ? "" : Number(e.target.value))}
                className="w-20 bg-black/50 border border-white/10 rounded px-2 py-2 text-sm font-label-mono text-white outline-none focus:border-brand-cyan/50 transition-colors appearance-none cursor-pointer"
              >
                <option value="" className="bg-[#131313]">Year</option>
                {Array.from({ length: 100 }, (_, i) => currentYear - i).map((y) => (
                  <option key={y} value={y} className="bg-[#131313]">{y}</option>
                ))}
              </select>
            </div>
            {ageError && (
              <p className="text-[10px] text-red-400 font-label-mono">{ageError}</p>
            )}
            {birthMonth !== "" && birthDay !== "" && birthYear !== "" && !ageError && (
              <p className="text-[10px] text-green-400/70 font-label-mono">
                {new Date(birthYear, birthMonth, birthDay).getFullYear() <= currentYear - 18
                  ? "18+ — You can see and post mature content"
                  : "Under 18 — NSFW content will be filtered for you"}
              </p>
            )}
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