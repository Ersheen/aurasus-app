"use client";

interface AuthGateProps {
  onAnonymousSignIn: () => void;
  onGoogleSignIn: () => void;
}

export default function AuthGate({ onAnonymousSignIn, onGoogleSignIn }: AuthGateProps) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#131313]/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="glass-card w-[100%] max-w-[420px] p-8 flex flex-col gap-6 onboarding-step shadow-2xl border border-brand-cyan/30 rounded-2xl relative overflow-hidden mx-auto my-auto">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-cyan/10 to-transparent pointer-events-none" />
        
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
            Choose how to enter.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
          <button
            onClick={onAnonymousSignIn}
            className="w-full py-3 font-bold glitch-hover flex items-center justify-center gap-0 rounded cursor-pointer"
            style={{ background: '#bcff00', color: '#131313', border: 'none' }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px', marginRight: '8px' }}>
              fingerprint
            </span>
            Enter Anonymously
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
            onClick={onGoogleSignIn}
            className="w-full py-3 font-bold glitch-hover flex items-center justify-center gap-0 rounded cursor-pointer"
            style={{ background: '#2a2a2a', border: 'none', color: '#e5e2e1' }}
          >
            <svg style={{ width: '20px', height: '20px', flexShrink: 0, marginRight: '10px' }} viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Continue with Google
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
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
            Anonymous = ephemeral. Google = persistent across devices.
          </span>
        </div>
      </div>
    </div>
  );
}