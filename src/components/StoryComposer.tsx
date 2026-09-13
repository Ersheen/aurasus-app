"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createStoryAction, createVoiceStoryAction } from "@/src/app/actions";
import { useVoiceRecorder } from "@/src/hooks/useVoiceRecorder";
import { processVoiceAudio, type DistortionEffect } from "@/src/lib/audioProcessor";
import { useProfile } from "./AuthProvider";

export interface StoryComposerProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function StoryComposer({ isOpen, onClose }: StoryComposerProps) {
  const { profile } = useProfile();
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) setIsClosing(false);
  }, [isOpen]);

  const handleClose = () => {
    setIsClosing(true);
    // Stop recording if active when closing
    if (isRecording) {
      stopRecording();
    }
    voice.clearRecording();
    onClose();
  };

  const show = isOpen && !isClosing;

  const [mode, setMode] = useState<"text" | "voice">("text");

  // Force mobile-friendly modal sizing
  useEffect(() => {
    if (show) {
      const modal = document.querySelector('[data-modal="composer"]');
      if (modal) {
        modal.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [show]);
  const [text, setText] = useState("");
  const [pitch, setPitch] = useState(50);
  const [effect, setEffect] = useState<DistortionEffect>("cyber");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSealed, setIsSealed] = useState(false);
  const [RevealThreshold, setRevealThreshold] = useState(10);
  const [isNsfw, setIsNsfw] = useState(false);

  // Processed audio state (after effects are applied)
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);

  // Voice recorder hook
  const voice = useVoiceRecorder();
  const {
    startRecording,
    stopRecording,
    clearRecording,
    isRecording,
    duration,
    audioBlob,
    audioUrl,
    analyserData,
    error: voiceError,
  } = voice;

  // Import the new NSFW detection function
  const [nsfwDetector, setNsfwDetector] = useState<((text: string) => Promise<number>) | null>(null);

  useEffect(() => {
    // Import the NSFW detection function dynamically
    import('@/src/lib/gemini')
      .then(module => {
        if (module.analyzeContentForNSFW) {
          setNsfwDetector(() => module.analyzeContentForNSFW);
        }
      })
      .catch(err => {
        console.error('Failed to load NSFW detection module:', err);
      });
  }, []);

  // Process audio through voice masking effects when raw recording is ready
  const processAudio = useCallback(async (blob: Blob) => {
    setIsProcessing(true);
    try {
      const processed = await processVoiceAudio(blob, {
        pitch,
        effect: effect as DistortionEffect,
      });
      setProcessedBlob(processed);
      const url = URL.createObjectURL(processed);
      if (processedUrl) URL.revokeObjectURL(processedUrl);
      setProcessedUrl(url);
    } catch (err) {
      console.error("Audio processing failed:", err);
      // Fallback: use raw audio if processing fails
      setProcessedBlob(blob);
      setProcessedUrl(audioUrl);
    } finally {
      setIsProcessing(false);
    }
  }, [pitch, effect, processedUrl, audioUrl]);

  // Trigger processing when raw audioBlob becomes available or filter settings change
  useEffect(() => {
    if (audioBlob && !isRecording) {
      processAudio(audioBlob);
    }
  }, [audioBlob, isRecording, pitch, effect]);

  // Audio preview playback
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);

  // Clean up processed URL on unmount
  useEffect(() => {
    return () => {
      if (processedUrl) URL.revokeObjectURL(processedUrl);
    };
  }, []);

  const togglePreviewPlayback = () => {
    if (!previewAudioRef.current) return;
    if (isPreviewPlaying) {
      previewAudioRef.current.pause();
      setIsPreviewPlaying(false);
    } else {
      previewAudioRef.current.play();
      setIsPreviewPlaying(true);
    }
  };

  // Reset preview when audio ends
  useEffect(() => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    const handleEnded = () => setIsPreviewPlaying(false);
    audio.addEventListener("ended", handleEnded);
    return () => audio.removeEventListener("ended", handleEnded);
  }, [audioUrl]);

  // Reset voice state when switching modes
  useEffect(() => {
    if (mode === "text") {
      if (isRecording) stopRecording();
      clearRecording();
      setProcessedBlob(null);
      if (processedUrl) URL.revokeObjectURL(processedUrl);
      setProcessedUrl(null);
      setIsPreviewPlaying(false);
    }
  }, [mode]);

  const handleRecordToggle = async () => {
    if (isRecording) {
      stopRecording();
    } else {
      // Clear previous recording before starting new one
      clearRecording();
      setIsPreviewPlaying(false);
      await startRecording();
    }
  };

  const handleReRecord = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setIsPreviewPlaying(false);
    clearRecording();
    setProcessedBlob(null);
    if (processedUrl) URL.revokeObjectURL(processedUrl);
    setProcessedUrl(null);
  };

  const handleSubmit = async () => {
    if (mode === "text" && !text.trim()) return;
    if (mode === "voice" && !processedBlob) return;
    setIsSubmitting(true);

    try {
      // Run automatic NSFW detection
      let autoDetectedNsfw = false;
      if (mode === "text" && text.trim()) {
        if (nsfwDetector) {
          autoDetectedNsfw = await nsfwDetector(text);
        } else {
          // Fallback to rule-based detection
          autoDetectedNsfw = detectNSFWWithRulesLocal(text);
        }
      } else if (mode === "voice" && processedBlob) {
        // For voice recordings, use content hash for detection
        if (nsfwDetector) {
          autoDetectedNsfw = await nsfwDetector(`voice recording duration: ${duration || 0} seconds`);
        } else {
          autoDetectedNsfw = detectNSFWWithRulesLocal(`voice recording duration: ${duration || 0} seconds`);
        }
      }

      if (mode === "text") {
        const formData = new FormData();
        formData.append("type", "text");
        formData.append("content", text);
        formData.append("is_sealed", isSealed ? "true" : "false");
        formData.append("reveal_threshold", String(RevealThreshold));
        
        // Use auto-detected value, but allow manual override
        const finalNsfw = isNsfw || autoDetectedNsfw > 0.7;
        formData.append("is_nsfw", finalNsfw ? "true" : "false");
        
        await createStoryAction(formData);
        setText("");
        setIsSealed(false);
        setRevealThreshold(10);
        setIsNsfw(false);
      } else {
        // Voice mode — upload processed (masked) audio
        const uploadBlob = processedBlob!;
        const ext = uploadBlob.type.includes("wav") ? "wav" : "webm";
        const formData = new FormData();
        formData.append("audio", uploadBlob, `recording.${ext}`);
        formData.append("duration", formatTime(duration));
        
        // Use auto-detected value for voice recordings
        const finalNsfw = isNsfw || autoDetectedNsfw > 0.7;
        formData.append("is_nsfw", finalNsfw ? "true" : "false");
        
        await createVoiceStoryAction(formData);
        clearRecording();
        setProcessedBlob(null);
        if (processedUrl) URL.revokeObjectURL(processedUrl);
        setProcessedUrl(null);
      }

      handleClose();
    } catch (err) {
      console.error("Failed to post:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isSubmitDisabled =
    isSubmitting ||
    isProcessing ||
    (mode === "text" && !text.trim()) ||
    (mode === "voice" && !processedBlob);

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-md transition-opacity duration-200 ease-out will-change-[opacity] ${
        show ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/90 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Fake Feed Background for aesthetic overlay */}
      <div className="pointer-events-none absolute inset-0 z-[-1] opacity-30" />

      {/* Modal */}
      <div
        className={`glass-card relative z-10 flex w-full max-w-2xl flex-col gap-lg overflow-hidden border border-white/10 p-lg shadow-[0_0_30px_rgba(0,0,0,0.8)] transition-all duration-200 ease-out will-change-[opacity,transform] ${
          show ? "translate-y-0 scale-100" : "translate-y-8 scale-95"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-outline-variant pb-md">
          <div className="flex items-center gap-sm">
            <span
              className="material-symbols-outlined text-brand-cyan"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              edit_square
            </span>
            <h2 className="font-headline-lg text-headline-lg tracking-tighter text-primary italic uppercase">
              Compose
            </h2>
          </div>
          <button
            onClick={handleClose}
            aria-label="Close"
            className="cursor-pointer text-on-surface-variant transition-colors hover:text-error"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-md border-b border-outline-variant/50">
          <button
            onClick={() => setMode("text")}
            className={`flex cursor-pointer items-center gap-xs px-md py-sm font-label-mono text-label-mono uppercase transition-colors ${
              mode === "text"
                ? "border-b-2 border-brand-accent bg-brand-accent/5 text-brand-accent"
                : "text-on-surface-variant hover:text-primary"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">notes</span>
            Text Entry
          </button>
          <button
            onClick={() => setMode("voice")}
            className={`flex cursor-pointer items-center gap-xs px-md py-sm font-label-mono text-label-mono uppercase transition-colors ${
              mode === "voice"
                ? "border-b-2 border-brand-accent bg-brand-accent/5 text-brand-accent"
                : "text-on-surface-variant hover:text-primary"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">mic</span>
            Voice Record
          </button>
        </div>

        {/* Body: Text Mode */}
        {mode === "text" && (
          <div className="flex min-h-[200px] flex-1 flex-col gap-md">
            <div className="relative h-full w-full">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, 500))}
                maxLength={500}
                className="text-glow h-full min-h-[150px] w-full resize-none rounded-none border-0 border-b border-outline-variant bg-transparent p-md font-label-mono text-primary transition-all placeholder:text-on-surface-variant/50 focus:border-brand-cyan focus:ring-0"
                placeholder="> Input Sealed thought..."
              />
              <div className="absolute bottom-2 right-2 font-label-data text-label-data text-on-surface-variant">
                {text.length}/500
              </div>
            </div>

            {/* Post Settings */}
            <div className="flex flex-col gap-sm pt-sm border-t border-outline-variant/30">
              {/* Sealed Drop */}
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSealed}
                    onChange={(e) => setIsSealed(e.target.checked)}
                    className="cursor-pointer appearance-none w-4 h-4 border border-outline-variant checked:bg-brand-cyan checked:border-brand-cyan transition-colors"
                  />
                  <span className={`font-label-mono text-label-mono uppercase transition-colors ${isSealed ? 'text-brand-cyan' : 'text-on-surface-variant'}`}>
                    Sealed Drop
                  </span>
                </label>
                {isSealed && (
                  <div className="flex items-center gap-2">
                    <span className="font-label-data text-label-data text-on-surface-variant">Threshold:</span>
                    <input
                      type="number"
                      min="5"
                      max="50"
                      value={RevealThreshold}
                      onChange={(e) => setRevealThreshold(Number(e.target.value))}
                      className="bg-transparent border border-outline-variant font-label-mono text-label-mono text-brand-cyan w-16 px-2 py-1 outline-none text-right"
                    />
                  </div>
                )}
              </div>

              {/* NSFW Toggle — only for 18+ users */}
              {profile && !profile.isUnderAge && (
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isNsfw}
                      onChange={(e) => setIsNsfw(e.target.checked)}
                      className="cursor-pointer appearance-none w-4 h-4 border border-outline-variant checked:bg-error checked:border-error transition-colors"
                    />
                    <span className={`font-label-mono text-label-mono uppercase transition-colors ${isNsfw ? 'text-error' : 'text-on-surface-variant'}`}>
                      Mark as NSFW
                    </span>
                  </label>
                  {isNsfw && (
                    <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-error/20 text-error border border-error/30 tracking-wider">
                      18+
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Aura Preview / Identity */}
            <div className="flex items-center gap-md pt-sm">
              <div
                className="h-10 w-10 rounded-full bg-gradient-to-tr from-brand-cyan to-brand-purple opacity-80 blur-[4px]"
                title="Your Current Aura"
              />
              <div className="flex flex-col">
                <span className="font-label-mono text-label-mono uppercase text-primary">
                  Anonymous Mode
                </span>
                <span className="font-label-data text-label-data text-brand-cyan">
                  Identity Masked
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Body: Voice Mode */}
        {mode === "voice" && (
          <div className="flex min-h-[200px] flex-1 flex-col gap-lg">
            {/* Error Message */}
            {voiceError && (
              <div className="flex items-center gap-sm border border-error/30 bg-error/10 p-sm">
                <span className="material-symbols-outlined text-error text-[16px]">
                  error
                </span>
                <span className="font-label-mono text-label-mono text-error">
                  {voiceError}
                </span>
              </div>
            )}

            {/* Recording / Preview State */}
            {!audioBlob ? (
              <>
                {/* Record Button and Live Visualizer */}
                <div className="flex flex-col items-center justify-center gap-md py-lg">
                  <button
                    onClick={handleRecordToggle}
                    className={`relative flex h-24 w-24 cursor-pointer items-center justify-center rounded-full border-2 transition-all ${
                      isRecording
                        ? "pulse-active border-error text-error"
                        : "border-brand-cyan text-brand-cyan hover:bg-brand-cyan/10"
                    }`}
                  >
                    {isRecording && (
                      <div className="absolute inset-0 -z-10 animate-ping rounded-full bg-error/30" />
                    )}
                    <span
                      className="material-symbols-outlined text-[48px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {isRecording ? "stop" : "mic"}
                    </span>
                  </button>
                  <div className="font-label-mono text-label-mono text-on-surface-variant">
                    {isRecording
                      ? `RECORDING... ${formatTime(duration)}`
                      : "TAP TO RECORD"}
                  </div>

                  {/* Live progress bar */}
                  {isRecording && (
                    <div className="w-full max-w-xs">
                      <div className="h-1 w-full bg-surface-container-highest">
                        <div
                          className="h-full bg-gradient-to-r from-brand-cyan to-brand-purple transition-all duration-1000 ease-linear"
                          style={{ width: `${(duration / 30) * 100}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between font-label-data text-label-data text-on-surface-variant">
                        <span>{formatTime(duration)}</span>
                        <span>00:30</span>
                      </div>
                    </div>
                  )}

                  {/* Live Waveform Visualizer */}
                  {isRecording && (
                    <div className="flex h-16 w-full max-w-xs items-end justify-center gap-[2px]">
                      {Array.from(analyserData)
                        .slice(0, 24)
                        .map((value, i) => (
                          <div
                            key={i}
                            className="w-[6px] rounded-t-sm bg-gradient-to-t from-brand-cyan to-brand-purple transition-all duration-75"
                            style={{
                              height: `${Math.max(4, (value / 255) * 100)}%`,
                            }}
                          />
                        ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                {/* Processing Indicator */}
                {isProcessing && (
                  <div className="flex flex-col items-center justify-center gap-md py-lg">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-brand-purple text-brand-purple">
                      <span className="material-symbols-outlined animate-spin text-[32px]">
                        progress_activity
                      </span>
                    </div>
                    <span className="font-label-mono text-label-mono uppercase text-brand-purple">
                      Applying Voice Mask...
                    </span>
                  </div>
                )}

                {/* Playback Preview (shown after processing completes) */}
                {!isProcessing && (
                  <div className="flex flex-col items-center justify-center gap-md py-lg">
                    {/* Hidden audio element for preview — plays the PROCESSED audio */}
                  {processedUrl && (
                    <audio
                      ref={previewAudioRef}
                      src={processedUrl}
                      preload="metadata"
                    />
                  )}

                  {/* Playback controls */}
                  <div className="flex items-center gap-lg">
                    <button
                      onClick={togglePreviewPlayback}
                      className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-2 border-brand-cyan text-brand-cyan transition-all hover:bg-brand-cyan/10"
                    >
                      <span
                        className="material-symbols-outlined text-[32px]"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        {isPreviewPlaying ? "pause" : "play_arrow"}
                      </span>
                    </button>
                    <div className="flex flex-col">
                      <span className="font-label-mono text-label-mono uppercase text-primary">
                        Recording Complete
                      </span>
                      <span className="font-label-data text-label-data text-brand-cyan">
                        Duration: {formatTime(duration)}
                      </span>
                    </div>
                  </div>

                  {/* Static waveform representation */}
                  <div className="flex h-12 w-full max-w-xs items-end justify-center gap-[2px]">
                    {Array.from({ length: 24 }, (_, i) => (
                      <div
                        key={i}
                        className={`w-[6px] rounded-t-sm bg-gradient-to-t from-brand-cyan to-brand-purple ${
                          isPreviewPlaying ? "animate-pulse" : ""
                        }`}
                        style={{
                          height: `${Math.max(
                            15,
                            Math.abs(Math.sin(i * 0.7)) * 100
                          )}%`,
                          animationDelay: `${i * 0.05}s`,
                        }}
                      />
                    ))}
                  </div>

                  {/* Re-record button */}
                  <button
                    onClick={handleReRecord}
                    className="flex cursor-pointer items-center gap-xs font-label-mono text-label-mono uppercase text-on-surface-variant transition-colors hover:text-error"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      refresh
                    </span>
                    Re-record
                  </button>
                  </div>
                )}
              </>
            )}

            {/* Voice Masking UI */}
            <div className="flex flex-col gap-md border-t border-outline-variant/30 pt-md">
              <h3 className="font-label-mono text-label-mono uppercase text-primary">
                Voice Masking Settings
              </h3>

              {/* Pitch Slider */}
              <div className="flex flex-col gap-sm">
                <div className="flex justify-between font-label-data text-label-data text-on-surface-variant">
                  <span>PITCH SHIFT</span>
                  <span className="text-brand-cyan">{pitch}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="h-1 w-full cursor-pointer appearance-none bg-surface-container-highest accent-brand-cyan outline-none"
                />
              </div>

              {/* Effect Toggle */}
              <div className="flex flex-col gap-sm">
                <span className="font-label-data text-label-data text-on-surface-variant">
                  DISTORTION FILTER
                </span>
                <div className="flex gap-2">
                  {(["cyber", "echo", "deep", "robot"] as const).map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setEffect(opt)}
                      className={`flex-1 cursor-pointer border py-2 font-label-mono text-label-mono uppercase transition-colors ${
                        effect === opt
                          ? "border-brand-purple bg-brand-purple/20 text-brand-purple"
                          : "border-outline-variant/30 bg-surface-container text-on-surface-variant hover:border-outline-variant"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Composer Actions */}
        <div className="mt-auto flex items-center justify-between border-t border-outline-variant/30 pt-md">
          <div className="flex gap-sm">

            <button
              className="cursor-pointer p-xs text-on-surface-variant transition-colors hover:text-brand-purple"
              title="Add Geotag"
            >
              <span className="material-symbols-outlined">location_on</span>
            </button>
          </div>
          <button
            onClick={handleSubmit}
            disabled={isSubmitDisabled}
            className={`glitch-hover btn-primary flex items-center gap-sm px-lg py-sm transition-all duration-200 ${
              isSubmitDisabled ? "cursor-not-allowed opacity-50" : ""
            }`}
          >
            <span
              className={`material-symbols-outlined text-[16px] ${
                isSubmitting ? "animate-spin" : ""
              }`}
            >
              {isSubmitting ? "progress_activity" : "send"}
            </span>
            {isSubmitting ? "ENCRYPTING..." : "Post Anonymously"}
          </button>
        </div>
      </div>
    </div>
  );
}

// Local fallback for NSFW detection (mirrors the server-side rule-based logic)
function detectNSFWWithRulesLocal(text: string): number {
  const lowerText = (text || "").toLowerCase();

  const strongIndicators = [
    'sex', 'sexual', 'porn', 'nude', 'naked', 'fuck', 'cock', 'vagina',
    'penis', 'breasts', 'nipples', 'dick', 'ass', 'cum', 'orgasm',
    'prostitute', 'hooker', 'whore', 'slut', 'cumshot', 'anal', 'oral',
    'hardcore', 'explicit', 'adult', 'mature', 'strip', 'stripper'
  ];

  const moderateIndicators = [
    'hot', 'sexy', 'bikini', 'lingerie', 'dildo', 'masturbat', 'erotic',
    'intimate', 'private parts', 'nude photo', 'adult film'
  ];

  let score = 0;
  for (const indicator of strongIndicators) {
    if (lowerText.includes(indicator)) {
      score = Math.max(score, 0.8);
      break;
    }
  }

  if (score === 0) {
    for (const indicator of moderateIndicators) {
      if (lowerText.includes(indicator)) {
        score = Math.max(score, 0.5);
        break;
      }
    }
  }

  if (score > 0) {
    if ((lowerText.includes('hot ') || lowerText.includes('hot\n') || lowerText.includes('hot\t')) &&
        !(lowerText.includes('hot sex') || lowerText.includes('hot porn'))) {
      score *= 0.3;
    }

    const explicitPhrases = [
      'sex with', 'sexual act', 'nude photo', 'naked body',
      'private parts exposed', 'explicit content'
    ];
    for (const phrase of explicitPhrases) {
      if (lowerText.includes(phrase)) {
        score = Math.max(score, 0.9);
        break;
      }
    }
  }

  return score;
}
