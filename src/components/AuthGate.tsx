"use client";

import { useState, useEffect } from "react";
import RecoverIdentityModal from "./RecoverIdentityModal";
import { getStoredSeed } from "@/src/lib/identity";

interface AuthGateProps {
  onAnonymousSignIn: () => void;
  onGoogleSignIn: () => void;
}

export default function AuthGate({ onAnonymousSignIn, onGoogleSignIn }: AuthGateProps) {
  const [showRecover, setShowRecover] = useState(false);
  const [hasStoredSeed, setHasStoredSeed] = useState(false);

  useEffect(() => {
    const seed = getStoredSeed();
    setHasStoredSeed(!!seed);
  }, []);

  return (
    <>
      {showRecover && <RecoverIdentityModal onClose={() => setShowRecover(false)} />}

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
        .aurasus-recover-btn {
          background: transparent !important;
          border: none !important;
          color: rgba(194,202,173,0.6) !important;
          cursor: pointer !important;
          font-family: "Space Mono", monospace !important;
          font-size: 11px !important;
          text-transform: uppercase !important;
          letter-spacing: 0.05em !important;
          padding: 8px 16px !important;
          transition: color 0.2s ease !important;
        }
        .aurasus-recover-btn:hover {
          color: #00f0ff !important;
        }
      `}} />
      
      <div className="aurasus-login-overlay">
        <div style={{
          pointerEvents: 'none',
          position: 'absolute',
          inset: 0,
          opacity: 0.03,
          backgroundImage: 'linear-gradient(rgba(188,255,0,1) 1px, transparent 1px), linear-gradient(90deg, rgba(188,255,0,1) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }} />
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

        <div className="aurasus-login-card">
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
              Your voice, your identity. No traces.
            </p>
          </div>

          {hasStoredSeed && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '999px',
              background: 'rgba(0,240,255,0.08)',
              border: '1px solid rgba(0,240,255,0.2)',
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: '14px', color: '#00f0ff' }}>
                key
              </span>
              <span style={{
                fontFamily: '"Space Mono", monospace',
                fontSize: '10px',
                color: '#00f0ff',
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}>
                Anonymous Identity Seed Active
              </span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', boxSizing: 'border-box' }}>
            <button
              onClick={onAnonymousSignIn}
              className="aurasus-login-btn"
              style={{ background: '#bcff00', color: '#131313', border: 'none' }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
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
              className="aurasus-login-btn"
              style={{ background: '#2a2a2a', border: 'none', color: '#e5e2e1' }}
            >
              <svg style={{ width: '20px', height: '20px', flexShrink: 0 }} viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </button>
          </div>

          <button
            onClick={() => setShowRecover(true)}
            className="aurasus-recover-btn"
          >
            {hasStoredSeed ? "Change Identity (Enter Seed)" : "Recover Identity (Seed Phrase)"}
          </button>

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
              No account needed. Your identity is your seed.
            </span>
          </div>
        </div>
      </div>
    </>
  );
}