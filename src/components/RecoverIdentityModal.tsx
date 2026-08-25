"use client";

import { useState } from "react";
import { validateSeedPhrase, storeSeed, hashSeed, SEED_WORDLIST } from "@/src/lib/identity";

interface RecoverIdentityModalProps {
  onClose: () => void;
}

export default function RecoverIdentityModal({ onClose }: RecoverIdentityModalProps) {
  const [step, setStep] = useState<"input" | "loading" | "success" | "error">("input");
  const [seedInput, setSeedInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const words = seedInput.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const isValid = words.length === 12 && words.every((w) => SEED_WORDLIST.includes(w));

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setSeedInput(text.toLowerCase().trim());
    } catch {
      // clipboard access denied
    }
  };

  const handleRecover = async () => {
    if (!validateSeedPhrase(seedInput)) {
      setErrorMessage("Invalid seed phrase. Must be exactly 12 valid words.");
      return;
    }

    setStep("loading");
    setErrorMessage("");

    try {
      const seedHash = hashSeed(seedInput.toLowerCase().trim());
      
      // Lookup profile by seed hash
      const { lookupProfileBySeedHash } = await import("@/src/app/actions");
      const result = await lookupProfileBySeedHash(seedHash);

      if (!result.profile) {
        setStep("error");
        setErrorMessage("No identity found for this seed phrase. Check your words and try again.");
        return;
      }

      // Store the seed for future logins
      storeSeed(seedInput.toLowerCase().trim());

      setStep("success");
      
      // Reload the page to pick up the stored seed
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      setStep("error");
      setErrorMessage(err.message || "Recovery failed. Try again.");
    }
  };

  const wordCount = words.length;
  const progressColor = wordCount === 0 ? "#424933" :
    wordCount <= 12 ? "#00f0ff" : "#ffb4ab";

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)' }}
    >
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          width: '100%',
          maxWidth: '480px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          borderRadius: '16px',
          border: '1px solid rgba(66,73,51,0.3)',
          background: 'rgba(19,19,19,0.9)',
          backdropFilter: 'blur(24px)',
          padding: '32px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontSize: '20px',
            fontWeight: 600,
            color: '#00f0ff',
            textTransform: 'uppercase',
            letterSpacing: '-0.01em',
            margin: 0,
          }}>
            Recover Identity
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(194,202,173,0.6)',
              cursor: 'pointer',
              fontSize: '20px',
              padding: '4px',
            }}
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <p style={{
          fontFamily: '"Inter", sans-serif',
          fontSize: '13px',
          lineHeight: '1.5',
          color: '#c2caad',
          margin: 0,
        }}>
          Enter your 12-word seed phrase to restore your identity on this device.
          Words should be separated by spaces.
        </p>

        {/* Seed Phrase Input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
            <span style={{
              fontFamily: '"Space Mono", monospace',
              fontSize: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'rgba(194,202,173,0.6)',
            }}>
              Seed Phrase ({wordCount}/12 words)
            </span>
            <button
              onClick={handlePaste}
              style={{
                background: 'rgba(0,240,255,0.1)',
                border: '1px solid rgba(0,240,255,0.2)',
                color: '#00f0ff',
                cursor: 'pointer',
                fontFamily: '"Space Mono", monospace',
                fontSize: '10px',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                padding: '4px 10px',
                borderRadius: '4px',
                transition: 'all 0.2s',
              }}
            >
              Paste
            </button>
          </div>

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            padding: '12px',
            borderRadius: '8px',
            background: 'rgba(0,0,0,0.4)',
            border: `1px solid ${progressColor}40`,
            minHeight: '80px',
            maxHeight: '160px',
            overflowY: 'auto',
          }}>
            {words.length === 0 ? (
              <span style={{
                fontFamily: '"Space Mono", monospace',
                fontSize: '12px',
                color: 'rgba(194,202,173,0.3)',
              }}>
                Type or paste your 12-word seed phrase...
              </span>
            ) : (
              words.map((word, i) => {
                const isValidWord = SEED_WORDLIST.includes(word);
                return (
                  <span
                    key={i}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      background: isValidWord ? 'rgba(0,240,255,0.1)' : 'rgba(255,180,171,0.1)',
                      border: `1px solid ${isValidWord ? 'rgba(0,240,255,0.2)' : 'rgba(255,180,171,0.2)'}`,
                      fontFamily: '"Space Mono", monospace',
                      fontSize: '12px',
                      color: isValidWord ? '#00f0ff' : '#ffb4ab',
                    }}
                  >
                    <span style={{ opacity: 0.4, fontSize: '9px', marginRight: '2px' }}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    {word}
                  </span>
                );
              })
            )}
          </div>

          {/* Progress bar */}
          <div style={{
            width: '100%',
            height: '2px',
            background: 'rgba(66,73,51,0.3)',
            borderRadius: '1px',
            overflow: 'hidden',
          }}>
            <div style={{
              width: `${Math.min((wordCount / 12) * 100, 100)}%`,
              height: '100%',
              background: progressColor,
              transition: 'all 0.3s ease',
              borderRadius: '1px',
            }} />
          </div>
        </div>

        {/* Error */}
        {errorMessage && (
          <div style={{
            padding: '10px 14px',
            borderRadius: '6px',
            background: 'rgba(255,180,171,0.1)',
            border: '1px solid rgba(255,180,171,0.2)',
            fontFamily: '"Space Mono", monospace',
            fontSize: '11px',
            color: '#ffb4ab',
          }}>
            {errorMessage}
          </div>
        )}

        {/* Success */}
        {step === "success" && (
          <div style={{
            padding: '10px 14px',
            borderRadius: '6px',
            background: 'rgba(0,240,255,0.1)',
            border: '1px solid rgba(0,240,255,0.2)',
            fontFamily: '"Space Mono", monospace',
            fontSize: '11px',
            color: '#00f0ff',
            textAlign: 'center',
          }}>
            Identity restored! Reloading...
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: '12px',
              borderRadius: '999px',
              background: 'transparent',
              border: '1px solid rgba(66,73,51,0.5)',
              color: '#c2caad',
              cursor: 'pointer',
              fontFamily: '"Space Grotesk", sans-serif',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleRecover}
            disabled={!isValid || step === "loading"}
            style={{
              flex: 1,
              padding: '12px',
              borderRadius: '999px',
              background: isValid && step !== "loading" ? '#00f0ff' : 'rgba(0,240,255,0.15)',
              border: 'none',
              color: isValid && step !== "loading" ? '#131313' : 'rgba(0,240,255,0.4)',
              cursor: isValid && step !== "loading" ? 'pointer' : 'not-allowed',
              fontFamily: '"Space Grotesk", sans-serif',
              fontSize: '13px',
              fontWeight: 600,
              transition: 'all 0.2s',
            }}
          >
            {step === "loading" ? "Searching..." : "Recover Identity"}
          </button>
        </div>
      </div>
    </div>
  );
}