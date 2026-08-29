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
    window.location.href = "/";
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
          setPendingSeedHash(seedHash);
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
        
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
          const currentUser = session?.user || null;
          setUser(currentUser);
          
          if (currentUser) {
            const hasProfile = await fetchProfile(currentUser.id);
            // Only set needsOnboarding if profile exists for this user
            // If anonymous with no profile AND no stored seed, DON'T onboard yet
            const storedSeed = getStoredSeed();
            if (!hasProfile && currentUser.is_anonymous && !storedSeed) {
              setNeedsOnboarding(false);
            } else {
              setNeedsOnboarding(!hasProfile);
            }
          } else {
            // SIGNED_OUT or no session
            setProfile(null);
            setNeedsOnboarding(false);
            setPendingSeedHash(null);
          }
          setIsReady(true);
        });

        const { data: { session } } = await supabase.auth.getSession();
        const currentUser = session?.user || null;
        setUser(currentUser);

        if (currentUser && !currentUser.is_anonymous) {
          // Google user - check profile
          const hasProfile = await fetchProfile(currentUser.id);
          setNeedsOnboarding(!hasProfile);
        } else if (!currentUser) {
          // No session - check for stored seed
          const storedSeed = getStoredSeed();
          if (storedSeed) {
            await tryRestoreSeedIdentity(storedSeed);
          } else {
            // No session, no seed = fresh visitor
            setNeedsOnboarding(false);
            setPendingSeedHash(null);
          }
        } else {
          // Anonymous user session exists - check if we have a seed or profile
          const storedSeed = getStoredSeed();
          const hasProfile = await fetchProfile(currentUser.id);
          
          if (!hasProfile && !storedSeed) {
            // Anonymous user with no profile AND no stored seed = fresh/returning without seed
            // Sign them out and show AuthGate
            await supabase.auth.signOut();
            setUser(null);
            setNeedsOnboarding(false);
            setPendingSeedHash(null);
          } else if (hasProfile) {
            // Has profile, all good
            setNeedsOnboarding(false);
          } else {
            // Has seed but no profile yet (shouldn't happen normally)
            setPendingSeedHash(hashSeed(storedSeed!));
            setNeedsOnboarding(true);
          }
        }
        
        setIsReady(true);
        clearTimeout(timeoutId);

        return () => subscription.unsubscribe();
      } catch (error) {
        console.error("Auth initialization failed:", error);
        setIsReady(true);
      }
    };

    timeoutId = setTimeout(() => { if (!isReady) setIsReady(true); }, 5000);
    initAuth();
    return () => clearTimeout(timeoutId);
  }, []);

  /** Anonymous sign-in with seed persistence */
  const handleAnonymousSignIn = async () => {
    const supabase = createClient();
    
    // Check existing seed or generate new
    let seed = getStoredSeed();
    if (!seed) {
      seed = generateSeedPhrase();
      storeSeed(seed);
    }

    const seedHash = hashSeed(seed);
    
    // Check if profile exists for this seed
    const { lookupProfileBySeedHash } = await import("@/src/app/actions");
    const result = await lookupProfileBySeedHash(seedHash);

    if (result.profile) {
      // Profile exists - sign in and link
      const { data: signInData } = await supabase.auth.signInAnonymously();
      if (signInData?.user) {
        const { linkAnonymousUserToProfileAction } = await import("@/src/app/actions");
        await linkAnonymousUserToProfileAction(result.profile.id, signInData.user.id);
        setUser(signInData.user);
        await fetchProfile(signInData.user.id);
      }
    } else {
      // No profile - new anonymous user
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

  /** Logout: ONLY clear session, KEEP seed for identity persistence */
  const handleLogout = async () => {
    // Don't clear seed - keep it so user can log back into same identity
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setNeedsOnboarding(false);
    setPendingSeedHash(null);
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