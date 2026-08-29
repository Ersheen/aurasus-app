"use client";

import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { createClient } from "@/src/lib/supabase/client";
import { User } from "@supabase/supabase-js";
import OnboardingModal from "./OnboardingModal";
import AuthGate from "./AuthGate";
import { getStoredSeed, storeSeed, clearStoredSeed, hashSeed, generateSeedPhrase } from "@/src/lib/identity";

interface ProfileContextType {
  profile: {
    id: string;
    codename: string;
    avatarUrl: string | null;
    bio: string;
    auraDominant: string;
    auraSpectrum: Record<string, number>;
    userId: string;
    googleEmail?: string | null;
  } | null;
  isGoogleLinked: boolean;
  refreshProfile: () => Promise<void>;
  forgetIdentity: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType | null>(null);

export const useProfile = () => {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error("useProfile must be used within an AuthProvider");
  }
  return context;
};

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isReady, setIsReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileContextType["profile"] | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [pendingSeedHash, setPendingSeedHash] = useState<string | null>(null);

  const fetchProfile = useCallback(async (userId: string) => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (error || !data) {
      setProfile(null);
      return false;
    }

    setProfile({
      id: data.id,
      codename: data.codename,
      avatarUrl: data.avatar_url,
      bio: data.bio,
      auraDominant: data.aura_dominant,
      auraSpectrum: data.aura_spectrum || {},
      userId: data.user_id,
      googleEmail: data.google_email || null,
    });
    return true;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  /** Forget identity completely - clear seed AND sign out */
  const forgetIdentity = useCallback(async () => {
    clearStoredSeed();
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setNeedsOnboarding(false);
    setPendingSeedHash(null);
  }, []);

  /** Try to restore identity from stored seed */
  const tryRestoreSeedIdentity = useCallback(async (seed: string) => {
    const seedHash = hashSeed(seed);
    const { lookupProfileBySeedHash } = await import("@/src/app/actions");
    const result = await lookupProfileBySeedHash(seedHash);
    
    if (result.profile) {
      const supabase = createClient();
      const { data: signInResult } = await supabase.auth.signInAnonymously();
      
      if (signInResult?.user) {
        setUser(signInResult.user);
        const hasProfile = await fetchProfile(signInResult.user.id);
        if (!hasProfile) {
          const { linkAnonymousUserToProfileAction } = await import("@/src/app/actions");
          await linkAnonymousUserToProfileAction(result.profile.id, signInResult.user.id);
          await fetchProfile(signInResult.user.id);
        }
        setNeedsOnboarding(false);
        return true;
      }
    }
    return false;
  }, [fetchProfile]);

  // Initialize auth - SEED is the ONLY source of truth
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    let isCancelled = false;

    const initAuth = async () => {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        console.error("Missing Supabase Environment Variables!");
        if (!isCancelled) setIsReady(true);
        return;
      }

      try {
        const supabase = createClient();
        
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (isCancelled) return;
          const currentUser = session?.user || null;
          setUser(currentUser);
          
          if (currentUser) {
            const hasProfile = await fetchProfile(currentUser.id);
            const storedSeed = getStoredSeed();
            if (!hasProfile && currentUser.is_anonymous && storedSeed) {
              setNeedsOnboarding(true);
            } else {
              setNeedsOnboarding(!hasProfile);
            }
          } else {
            setProfile(null);
            setNeedsOnboarding(false);
            setPendingSeedHash(null);
          }
          if (!isCancelled) setIsReady(true);
        });

        const { data: { session } } = await supabase.auth.getSession();
        const currentUser = session?.user || null;
        
        if (isCancelled) return;

        // THE SEED IS THE ONLY SOURCE OF TRUTH
        const storedSeed = getStoredSeed();

        if (storedSeed) {
          // We have a seed - try to restore identity
          const restored = await tryRestoreSeedIdentity(storedSeed);
          if (!restored) {
            clearStoredSeed();
            await supabase.auth.signOut();
            setUser(null);
            setNeedsOnboarding(false);
            setPendingSeedHash(null);
          }
        } else {
          // NO SEED = No identity. Force clean state.
          if (currentUser && currentUser.is_anonymous) {
            await supabase.auth.signOut();
          }
          setUser(null);
          setNeedsOnboarding(false);
          setPendingSeedHash(null);
        }
        
        if (!isCancelled) {
          setIsReady(true);
        }
        clearTimeout(timeoutId);

        return () => { subscription.unsubscribe(); };
      } catch (error) {
        console.error("Auth initialization failed:", error);
        if (!isCancelled) setIsReady(true);
      }
    };

    timeoutId = setTimeout(() => { if (!isReady && !isCancelled) setIsReady(true); }, 5000);
    initAuth();
    return () => { isCancelled = true; clearTimeout(timeoutId); };
  }, []);

  /** Anonymous sign-in with seed persistence */
  const handleAnonymousSignIn = async () => {
    const supabase = createClient();
    
    let seed = getStoredSeed();
    if (!seed) {
      seed = generateSeedPhrase();
      storeSeed(seed);
    }

    const seedHash = hashSeed(seed);
    
    const { lookupProfileBySeedHash } = await import("@/src/app/actions");
    const result = await lookupProfileBySeedHash(seedHash);

    if (result.profile) {
      const { data: signInData } = await supabase.auth.signInAnonymously();
      if (signInData?.user) {
        const { linkAnonymousUserToProfileAction } = await import("@/src/app/actions");
        await linkAnonymousUserToProfileAction(result.profile.id, signInData.user.id);
        setUser(signInData.user);
        await fetchProfile(signInData.user.id);
        setNeedsOnboarding(false);
      }
    } else {
      const { data: signInData } = await supabase.auth.signInAnonymously();
      if (signInData?.user) {
        setUser(signInData.user);
        setPendingSeedHash(seedHash);
        setNeedsOnboarding(true);
      }
    }
  };

  /** Google sign-in */
  const handleGoogleSignIn = async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-md">
          <div className="h-12 w-12 animate-spin rounded-full border-t-2 border-brand-cyan" />
          <span className="font-label-mono text-label-mono uppercase text-brand-cyan pulse-active">
            Establishing Secure Connection...
          </span>
        </div>
      </div>
    );
  }

  if (user) {
    if (needsOnboarding) {
      return (
        <OnboardingModal
          pendingSeedHash={pendingSeedHash}
          onComplete={() => {
            setNeedsOnboarding(false);
            refreshProfile();
          }}
        />
      );
    }
    
    return (
      <ProfileContext.Provider value={{ profile, isGoogleLinked: !user.is_anonymous, refreshProfile, forgetIdentity }}>
        {children}
      </ProfileContext.Provider>
    );
  }

  return (
    <AuthGate
      onAnonymousSignIn={handleAnonymousSignIn}
      onGoogleSignIn={handleGoogleSignIn}
    />
  );
}

export { ProfileContext };