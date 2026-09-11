"use client";

import { useEffect, useState, useRef, createContext, useContext, useCallback } from "react";
import { createClient } from "@/src/lib/supabase/client";
import { fetchProfileAction, migrateAnonymousDataAction } from "@/src/app/actions";
import { User } from "@supabase/supabase-js";
import OnboardingModal from "./OnboardingModal";
import AuthGate from "./AuthGate";
import toast from "react-hot-toast";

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
    isUnderAge?: boolean;
    showNsfw?: boolean;
  } | null;
  isAnonymous: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  connectGoogle: () => Promise<void>;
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
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  // Ref to prevent onAuthStateChange from duplicating work done by
  // handleAnonymousSignIn — the listener fires for every auth event
  // including ones we trigger ourselves.
  const signInInProgress = useRef(false);

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const result = await fetchProfileAction(userId);
      if (!result) {
        setProfile(null);
        return false;
      }
      setProfile(result);
      return true;
    } catch (err) {
      console.error("fetchProfile failed:", err);
      setProfile(null);
      return false;
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setIsAnonymous(false);
    setNeedsOnboarding(false);
    window.location.href = "/";
  }, []);

  const connectGoogle = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      // Save current user ID so we can migrate data after Google sign-in.
      // linkIdentity is disabled on this Supabase project, so we do a full
      // signInWithOAuth and migrate the anonymous data afterward.
      localStorage.setItem("aurasus_migrate_from", user.id);
      localStorage.setItem("aurasus_migrate_codename", profile?.codename || "");
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  }, [profile]);

  const handleAnonymousSignIn = useCallback(async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    setAuthError(null);
    signInInProgress.current = true;

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInAnonymously();

      if (error) {
        console.error("Anonymous sign-in error:", error);
        const msg = error.message?.includes("not enabled")
          ? "Anonymous sign-in is not enabled. Enable it in Supabase → Auth → Providers."
          : (error.message || "Failed to sign in anonymously.");
        setAuthError(msg);
        toast.error(msg);
        signInInProgress.current = false;
        setIsSigningIn(false);
        return;
      }

      if (!data?.user) {
        const msg = "Sign-in succeeded but no user was returned. Please try again.";
        setAuthError(msg);
        toast.error(msg);
        signInInProgress.current = false;
        setIsSigningIn(false);
        return;
      }

      // Fetch profile FIRST — do not set user/needsOnboarding until we know
      // whether the user already has a profile.  This avoids a flash where
      // user is set but needsOnboarding is false and profile is null.
      let hasProfile = false;
      try {
        hasProfile = await fetchProfile(data.user.id);
      } catch (profileErr) {
        console.error("Profile fetch after sign-in failed:", profileErr);
      }

      // Batch all state updates in one synchronous block so React 18
      // merges them into a single re-render with consistent state.
      setUser(data.user);
      setIsAnonymous(true);
      setNeedsOnboarding(!hasProfile);
      signInInProgress.current = false;
      setIsSigningIn(false);
    } catch (err: any) {
      console.error("Anonymous sign-in crashed:", err);
      const msg = err?.message || "Connection failed. Please try again.";
      setAuthError(msg);
      toast.error(msg);
      signInInProgress.current = false;
      setIsSigningIn(false);
    }
  }, [fetchProfile, isSigningIn]);

  const handleGoogleSignIn = useCallback(async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
    } catch (err: any) {
      console.error("Google sign-in failed:", err);
      toast.error("Google sign-in failed. Please try again.");
    }
  }, []);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    let isCancelled = false;
    let subscription: { unsubscribe: () => void } | null = null;

    const initAuth = async () => {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        console.error("Missing Supabase Environment Variables!");
        if (!isCancelled) setIsReady(true);
        return;
      }

      try {
        const supabase = createClient();

        // Clean up legacy localStorage flag from previous auth-chosen approach
        if (typeof window !== "undefined") {
          localStorage.removeItem("aurasus_auth_chosen");
        }

        // ── Step 1: Resolve the initial session in ONE code path ──────────
        // This avoids the race condition where onAuthStateChange and
        // getSession() both try to manage state concurrently.
        const { data: { session } } = await supabase.auth.getSession();
        const currentUser = session?.user || null;

        if (isCancelled) return;

        if (currentUser) {
          const hasProfile = await fetchProfile(currentUser.id);
          const anon = currentUser.is_anonymous || false;

          if (anon && !hasProfile) {
            // Anonymous user who never completed onboarding — clear stale
            // session so the AuthGate (first step) is shown.
            await supabase.auth.signOut();
            setUser(null);
            setIsAnonymous(false);
            setNeedsOnboarding(false);
          } else {
            setUser(currentUser);
            setIsAnonymous(anon);
            setNeedsOnboarding(!hasProfile);
          }
        } else {
          setUser(null);
          setIsAnonymous(false);
          setNeedsOnboarding(false);
        }

        if (isCancelled) return;
        setIsReady(true);
        clearTimeout(timeoutId);

        // ── Step 2: Listen for FUTURE auth changes only ──────────────────
        // After isReady=true the gate/onboarding/feed is already rendered.
        // This listener handles sign-in, sign-out, and token events that
        // happen AFTER the initial render.
        const { data: { subscription: sub } } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (isCancelled) return;

          // When handleAnonymousSignIn (or handleGoogleSignIn) is in
          // progress we already manage all state updates.  Skip to avoid
          // a duplicate race that creates an intermediate render with an
          // inconsistent profile / needsOnboarding combination.
          if (signInInProgress.current) return;

          const user = session?.user || null;

          if (user) {
            const anon = user.is_anonymous || false;

            if (event === "SIGNED_IN") {
              // Check if there's anonymous data to migrate (from Link Google flow)
              const oldUserId = localStorage.getItem("aurasus_migrate_from");
              if (oldUserId && !anon && oldUserId !== user.id) {
                try {
                  await migrateAnonymousDataAction(oldUserId);
                  localStorage.removeItem("aurasus_migrate_from");
                  localStorage.removeItem("aurasus_migrate_codename");
                } catch (err) {
                  console.error("Migration failed:", err);
                }
              }

              // Fetch profile first, then batch all state updates so
              // React merges them into a single consistent render.
              const hasProfile = await fetchProfile(user.id);
              setUser(user);
              setIsAnonymous(anon);
              setNeedsOnboarding(!hasProfile);
            } else {
              // TOKEN_REFRESHED, INITIAL_SESSION etc. — just sync user state
              setUser(user);
              setIsAnonymous(anon);
            }
          } else {
            setUser(null);
            setProfile(null);
            setIsAnonymous(false);
            setNeedsOnboarding(false);
          }
        });
        subscription = sub;
      } catch (error) {
        console.error("Auth initialization failed:", error);
        if (!isCancelled) setIsReady(true);
      }
    };

    timeoutId = setTimeout(() => { if (!isReady && !isCancelled) setIsReady(true); }, 5000);
    initAuth();
    return () => { isCancelled = true; clearTimeout(timeoutId); subscription?.unsubscribe(); };
  }, []);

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
          onComplete={(newProfile?: any) => {
            setNeedsOnboarding(false);
            if (newProfile) {
              // Server action returned the profile — use it directly
              // instead of re-fetching (which fails due to RLS on user_id)
              setProfile({
                id: newProfile.id,
                codename: newProfile.codename,
                avatarUrl: newProfile.avatar_url,
                bio: newProfile.bio || "",
                auraDominant: newProfile.aura_dominant || "primary",
                auraSpectrum: newProfile.aura_spectrum || {},
                userId: newProfile.user_id,
                googleEmail: newProfile.google_email || null,
                isUnderAge: newProfile.is_under_age ?? false,
                showNsfw: newProfile.show_nsfw ?? true,
              });
            } else {
              refreshProfile();
            }
          }}
        />
      );
    }
    
    return (
      <ProfileContext.Provider value={{ 
        profile, 
        isAnonymous,
        refreshProfile, 
        signOut,
        connectGoogle 
      }}>
        {children}
      </ProfileContext.Provider>
    );
  }

  return (
    <AuthGate
      onAnonymousSignIn={handleAnonymousSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      isLoading={isSigningIn}
      error={authError}
    />
  );
}

export { ProfileContext };