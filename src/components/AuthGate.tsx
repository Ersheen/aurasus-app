"use client";

interface AuthGateProps {
  onAnonymousSignIn: () => void;
  onGoogleSignIn: () => void;
  isLoading?: boolean;
  error?: string | null;
}

export default function AuthGate({ onAnonymousSignIn, onGoogleSignIn, isLoading, error }: AuthGateProps) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#131313]/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="glass-card w-full max-w-[420px] p-8 flex flex-col gap-6 onboarding-step shadow-2xl border border-brand-cyan/30 rounded-2xl relative overflow-hidden mx-auto my-auto">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-cyan/10 to-transparent pointer-events-none" />
        
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="font-headline-xl text-4xl font-bold tracking-tight text-white italic uppercase neon-text-glow">
            AURASUS
          </h1>
          <p className="font-body text-sm text-on-surface-variant leading-relaxed">
            Sealed anonymous feed.<br />
            Choose how to enter.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 border border-error/40 bg-error/10 p-3 rounded text-error text-xs font-label-mono">
            <span className="material-symbols-outlined text-[16px] shrink-0">error</span>
            <span className="break-words">{error}</span>
          </div>
        )}

        <div className="flex flex-col gap-3 w-full">
          <button
            onClick={onAnonymousSignIn}
            disabled={isLoading}
            className="w-full py-3 font-bold glitch-hover flex items-center justify-center gap-2 rounded transition-all duration-200 cursor-pointer bg-[#bcff00] text-[#131313] hover:bg-[#d4ff2a] active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                Connecting...
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[18px]">fingerprint</span>
                Enter Anonymously
              </>
            )}
          </button>

          <div className="flex items-center gap-3 w-full">
            <div className="flex-1 h-px bg-[rgba(66,73,51,0.3)]" />
            <span className="font-mono text-[9px] uppercase tracking-wider text-[rgba(194,202,173,0.4)]">
              or
            </span>
            <div className="flex-1 h-px bg-[rgba(66,73,51,0.3)]" />
          </div>

          <button
            onClick={onGoogleSignIn}
            disabled={isLoading}
            className="w-full py-3 font-bold glitch-hover flex items-center justify-center gap-2 rounded transition-all duration-200 cursor-pointer bg-[#2a2a2a] text-[#e5e2e1] hover:bg-[#3a3a3a] active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Continue with Google
          </button>
        </div>

        <div className="flex flex-col items-center gap-1 text-center">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[12px] text-green-400">lock</span>
            <span className="font-label-data text-label-data uppercase tracking-wider text-on-surface-variant/50">
              Anonymous = session only
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[12px] text-green-400">cloud</span>
            <span className="font-label-data text-label-data uppercase tracking-wider text-on-surface-variant/50">
              Google = syncs across devices
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
