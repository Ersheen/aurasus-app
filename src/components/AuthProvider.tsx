"use client";

import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { createClient } from "@/src/lib/supabase/client";
import { User } from "@supabase/supabase-js";
import OnboardingModal from "./OnboardingModal";
import AuthGate from "./AuthGate";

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

const AUTH_CHOICE_KEY = "aurasus_auth_chosen";

function getAuthChosen(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(AUTH_CHOICE_KEY) === "true";
}

function setAuthChosen() {
  if (typeof window !== "undefined") {
    localStorage.setItem(AUTH_CHOICE_KEY, "true");
  }
}

function clearAuthChosen() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(AUTH_CHOICE_KEY);
  }
}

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

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    clearAuthChosen();
    setUser(null);
    setProfile(null);
    setIsAnonymous(false);
    setNeedsOnboarding(false);
    window.location.href = "/";
  }, []);

  const connectGoogle = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?link=true` },
    });
  }, []);

  const handleAnonymousSignIn = useCallback(async () => {
    setAuthChosen();
    const supabase = createClient();
    const { data } = await supabase.auth.signInAnonymously();
    if (data?.user) {
      setUser(data.user);
      setIsAnonymous(true);
      const hasProfile = await fetchProfile(data.user.id);
      setNeedsOnboarding(!hasProfile);
    }
  }, [fetchProfile]);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthChosen();
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }, []);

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
            const anon = currentUser.is_anonymous || false;
            setIsAnonymous(anon);
            setNeedsOnboarding(!hasProfile);
          } else {
            setProfile(null);
            setIsAnonymous(false);
            setNeedsOnboarding(false);
          }
          if (!isCancelled) setIsReady(true);
        });

        const { data: { session } } = await supabase.auth.getSession();
        const currentUser = session?.user || null;
        
        if (isCancelled) return;

        // KEY FIX: If there's an anonymous session but user NEVER chose auth,
        // it's a stale session - sign out and show AuthGate
        const authChosen = getAuthChosen();
        
        if (currentUser && currentUser.is_anonymous && !authChosen) {
          // Stale anonymous session - user never chose to log in
          await supabase.auth.signOut();
          setUser(null);
          setIsAnonymous(false);
          setNeedsOnboarding(false);
        } else if (currentUser) {
          // Valid session (either user chose auth, or Google user)
          setUser(currentUser);
          const hasProfile = await fetchProfile(currentUser.id);
          const anon = currentUser.is_anonymous || false;
          setIsAnonymous(anon);
          setNeedsOnboarding(!hasProfile);
        } else {
          // No session
          setUser(null);
          setIsAnonymous(false);
          setNeedsOnboarding(false);
        }
        
        if (!isCancelled) setIsReady(true);
        clearTimeout(timeoutId);

        return () => subscription.unsubscribe();
      } catch (error) {
        console.error("Auth initialization failed:", error);
        if (!isCancelled) setIsReady(true);
      }
    };

    timeoutId = setTimeout(() => { if (!isReady && !isCancelled) setIsReady(true); }, 5000);
    initAuth();
    return () => { isCancelled = true; clearTimeout(timeoutId); };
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
          onComplete={() => {
            setNeedsOnboarding(false);
            refreshProfile();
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
    />
  );
}

export { ProfileContext };