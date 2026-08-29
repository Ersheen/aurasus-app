"use client";

import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { createClient } from "@/src/lib/supabase/client";
import { User } from "@supabase/supabase-js";
import OnboardingModal from "./OnboardingModal";

interface ProfileContextType {
  profile: {
    id: string;
    codename: string;
    avatarUrl: string | null;
    bio: string;
    auraDominant: string;
    auraSpectrum: Record<string, number>;
    userId: string;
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
    });
    return true;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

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

        if (currentUser) {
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

  /** Google sign-in */
  const handleGoogleSignIn = async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  /** Anonymous sign-in (guest mode) */
  const handleAnonymousSignIn = async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.signInAnonymously();
    if (data?.user) {
      setUser(data.user);
      setNeedsOnboarding(true);
    }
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
        isGoogleLinked: !user.is_anonymous,
        refreshProfile 
      }}>
        {children}
      </ProfileContext.Provider>
    );
  }

  // Not authenticated — show login screen
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        .aurasus-login-overlay {
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          right: 0 !important;
          bottom: 0 !important;
          width: 100vw !important;
          height: 100vh !important;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          background: #131313 !important;
          padding: 16px !important;
          overflow: auto !important;
          box-sizing: border-box !important;
          z-index: 99999 !important;
        }
        .aurasus-login-card {
          position: relative !important;
          z-index: 10 !important;
          display: flex !important;
          width: calc(100vw - 32px) !important;
          max-width: 420px !important;
          flex-direction: column !important;
          align-items: center !important;
          gap: 28px !important;
          border-radius: 16px !important;
          border: 1px solid rgba(66,73,51,0.3) !important;
          background: rgba(19,19,19,0.6) !important;
          backdrop-filter: blur(24px) !important;
          -webkit-backdrop-filter: blur(24px) !important;
          padding: 32px 24px !important;
          box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5) !important;
          box-sizing: border-box !important;
        }
        .aurasus-login-btn {
          display: flex !important;
          width: 100% !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 10px !important;
          border-radius: 9999px !important;
          padding: 14px 20px !important;
          cursor: pointer !important;
          font-family: "Space Grotesk", sans-serif !important;
          font-size: 14px !important;
          font-weight: 600 !important;
          box-sizing: border-box !important;
          white-space: nowrap !important;
          transition: all 0.2s ease !important;
        }
        .aurasus-login-btn:hover {
          transform: translateY(-1px);
        }
        .aurasus-login-btn:active {
          transform: translateY(0);
        }
      `}} />
      
      <div className="aurasus-login-overlay">
        {/* Background grid */}
        <div style={{
          pointerEvents: 'none',
          position: 'absolute',
          inset: 0,
          opacity: 0.03,
          backgroundImage: 'linear-gradient(rgba(188,255,0,1) 1px, transparent 1px), linear-gradient(90deg, rgba(188,255,0,1) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }} />

        {/* Gradient blobs */}
        <div style={{
          pointerEvents: 'none',
          position: 'absolute',
          left: '10%',
          top: '20%',
          width: '500px',
          height: '500px',
          borderRadius: '50%',
          background: 'rgba(0,240,255,0.15)',
          filter: 'blur(100px)',
        }} />
        <div style={{
          pointerEvents: 'none',
          position: 'absolute',
          right: '10%',
          bottom: '20%',
          width: '400px',
          height: '400px',
          borderRadius: '50%',
          background: 'rgba(207,92,255,0.15)',
          filter: 'blur(100px)',
        }} />

        {/* Login Card */}
        <div className="aurasus-login-card">
          {/* Title */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', textAlign: 'center' }}>
            <h1 style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontSize: '32px',
              fontWeight: 700,
              fontStyle: 'italic',
              textTransform: 'uppercase',
              letterSpacing: '-0.05em',
              color: '#ffffff',
              textShadow: '0 0 20px rgba(188,255,0,0.4)',
              margin: 0,
            }}>
              AURASUS
            </h1>
            <p style={{
              fontFamily: '"Inter", sans-serif',
              fontSize: '14px',
              lineHeight: '1.6',
              color: '#c2caad',
              margin: 0,
            }}>
              Sealed anonymous feed.<br />
              Your identity is protected, your voice is heard.
            </p>
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', boxSizing: 'border-box' }}>
            <button
              onClick={handleGoogleSignIn}
              className="aurasus-login-btn"
              style={{ background: '#bcff00', color: '#131313', border: 'none' }}
            >
              <svg style={{ width: '20px', height: '20px', flexShrink: 0 }} viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </button>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              width: '100%',
            }}>
              <div style={{ flex: 1, height: '1px', background: 'rgba(66,73,51,0.3)' }} />
              <span style={{
                fontFamily: '"Space Mono", monospace',
                fontSize: '9px',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: 'rgba(194,202,173,0.4)',
              }}>
                or
              </span>
              <div style={{ flex: 1, height: '1px', background: 'rgba(66,73,51,0.3)' }} />
            </div>

            <button
              onClick={handleAnonymousSignIn}
              className="aurasus-login-btn"
              style={{ background: '#2a2a2a', border: 'none', color: '#e5e2e1' }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                visibility_off
              </span>
              Enter as Guest
            </button>
          </div>

          {/* Footer */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '14px', color: '#9fd800' }}>
                shield
              </span>
              <span style={{
                fontFamily: '"Space Mono", monospace',
                fontSize: '10px',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'rgba(194,202,173,0.7)',
              }}>
                Google = permanent account. Guest = this session only.
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export { ProfileContext };