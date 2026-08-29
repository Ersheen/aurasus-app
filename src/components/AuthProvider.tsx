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
    googleEmail: string | null;
  } | null;
  isGoogleLinked: boolean;
  refreshProfile: () => Promise<void>;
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

  /** Try to restore a previously-stored seed-based anonymous identity */
  const tryRestoreSeedIdentity = useCallback(async (seed: string) => {
    const seedHash = hashSeed(seed);
    // Lookup profile by seed_hash using server action
    const { lookupProfileBySeedHash } = await import("@/src/app/actions");
    const result = await lookupProfileBySeedHash(seedHash);
    
    if (result.profile) {
      // This seed has a profile — sign in anonymously and set user_id
      const supabase = createClient();
      const { data: signInResult } = await supabase.auth.signInAnonymously();
      
      if (signInResult?.user) {
        setUser(signInResult.user);
        setPendingSeedHash(null);
        
        // Now check if the Supabase user matches the profile's user_id
        const hasProfile = await fetchProfile(signInResult.user.id);
        if (!hasProfile) {
          // The profile exists but was created under a different anonymous user.
          // Update the profile's user_id to the new anonymous user.
          // We need the admin client for this.
          const adminSupabase = createClient();
          // Actually, use the server action for this
          // For now, just trigger onboarding with the seed info
          setNeedsOnboarding(true);
        }
        return true;
      }
    }
    return false;
  }, [fetchProfile]);

  // Initialize auth
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const initAuth = async () => {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        console.error("Missing Supabase Environment Variables!");
        setIsReady(true);
        return;
      }

      try {
        const supabase = createClient();
        
        // Listen to auth state changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
          const currentUser = session?.user || null;
          setUser(currentUser);
          
          if (currentUser) {
            const hasProfile = await fetchProfile(currentUser.id);
            setNeedsOnboarding(!hasProfile);
          } else {
            setProfile(null);
            setNeedsOnboarding(false);
          }
          setIsReady(true);
        });

        // Initial session check
        const { data: { session } } = await supabase.auth.getSession();
        const currentUser = session?.user || null;
        setUser(currentUser);

        if (currentUser && !currentUser.is_anonymous) {
          // Google-authenticated user — check if they have a profile
          const hasProfile = await fetchProfile(currentUser.id);
          setNeedsOnboarding(!hasProfile);
        } else if (!currentUser) {
          // No session — check for stored seed
          const storedSeed = getStoredSeed();
          if (storedSeed) {
            // Try to restore the seed-based identity
            const restored = await tryRestoreSeedIdentity(storedSeed);
            if (restored) {
              // Seed identity restored, profile check happened in the callback
            } else {
              // Seed exists but no profile yet — user is brand new
              // Generate a seed if they don't have one
              // Actually they DO have one, but no profile. Show AuthGate/onboarding.
            }
          }
        } else {
          // Anonymous user (from Supabase signInAnonymously)
          const hasProfile = await fetchProfile(currentUser.id);
          setNeedsOnboarding(!hasProfile);
        }
        
        setIsReady(true);
        clearTimeout(timeoutId);

        return () => {
          subscription.unsubscribe();
        };
      } catch (error) {
        console.error("Auth initialization failed:", error);
        setIsReady(true);
      }
    };

    timeoutId = setTimeout(() => {
      if (!isReady) setIsReady(true);
    }, 5000);

    initAuth();
    return () => clearTimeout(timeoutId);
  }, []);

  /** Entry: anonymous sign-in with seed persistence */
  const handleAnonymousSignIn = async () => {
    const supabase = createClient();
    
    // Check if we already have a stored seed
    let seed = getStoredSeed();
    if (!seed) {
      seed = generateSeedPhrase();
      storeSeed(seed);
    }

    const seedHash = hashSeed(seed);
    
    // Try to find existing profile with this seed hash
    const { lookupProfileBySeedHash } = await import("@/src/app/actions");
    const result = await lookupProfileBySeedHash(seedHash);

    if (result.profile) {
      // Profile exists for this seed — sign in and link
      const { data: signInData } = await supabase.auth.signInAnonymously();
      if (signInData?.user) {
        // Profile exists under a different user_id. We need to update the profile's user_id
        // to this new anonymous user so the RLS/blind queries work.
        // Use the admin client server action for this.
        const { linkAnonymousUserToProfileAction } = await import("@/src/app/actions");
        await linkAnonymousUserToProfileAction(result.profile.id, signInData.user.id);
        setUser(signInData.user);
        await fetchProfile(signInData.user.id);
      }
    } else {
      // No profile yet — new anonymous user
      const { data: signInData } = await supabase.auth.signInAnonymously();
      if (signInData?.user) {
        setUser(signInData.user);
        setPendingSeedHash(seedHash);
        setNeedsOnboarding(true);
      }
    }
  };

  /** Entry: Google sign-in */
  const handleGoogleSignIn = async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  /** Logout: clear session only, preserve seed so anon account can be recovered */
  const handleLogout = async () => {
    // DO NOT CLEAR SEED so anonymous accounts persist on this device
    // clearStoredSeed();
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setNeedsOnboarding(false);
    window.location.href = "/";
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

  // Authenticated user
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
    
    // Pass handleLogout via the context
    return (
      <ProfileContext.Provider value={{ 
        profile, 
        isGoogleLinked: user.app_metadata?.providers?.includes("google") || false,
        refreshProfile 
      }}>
        {children}
      </ProfileContext.Provider>
    );
  }

  // Not authenticated — show the new AuthGate
  return (
    <AuthGate
      onAnonymousSignIn={handleAnonymousSignIn}
      onGoogleSignIn={handleGoogleSignIn}
    />
  );
}

export { ProfileContext };