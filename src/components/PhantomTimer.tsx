"use client";

import { useState, useEffect } from "react";

interface PhantomTimerProps {
  expiresAt: string; // ISO date string
  onExpired?: () => void;
}

export default function PhantomTimer({ expiresAt, onExpired }: PhantomTimerProps) {
  const [timeLeft, setTimeLeft] = useState("");
  const [percentLeft, setPercentLeft] = useState(100);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const expiryTime = new Date(expiresAt).getTime();
    // Estimate total duration as the time from creation (now - created) to expiry
    // For simplicity, we'll base decay on remaining time ratio
    
    const tick = () => {
      const now = Date.now();
      const remaining = expiryTime - now;

      if (remaining <= 0) {
        setIsExpired(true);
        setTimeLeft("EXPIRED");
        setPercentLeft(0);
        onExpired?.();
        return;
      }

      // Calculate percentage (assume max 24h = 86400000ms)
      const totalDuration = 24 * 60 * 60 * 1000; // assume 24h max for scaling
      const pct = Math.min(100, (remaining / totalDuration) * 100);
      setPercentLeft(pct);

      // Format time
      const hours = Math.floor(remaining / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);

      if (hours > 0) {
        setTimeLeft(`${hours}h ${minutes}m`);
      } else if (minutes > 0) {
        setTimeLeft(`${minutes}m ${seconds}s`);
      } else {
        setTimeLeft(`${seconds}s`);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpired]);

  if (isExpired) return null;

  const getDecayClass = () => {
    if (percentLeft > 50) return "";
    if (percentLeft > 15) return "text-yellow-400";
    return "text-error animate-pulse";
  };

  return (
    <div className={`flex items-center gap-1 font-label-data text-label-data ${getDecayClass()}`}>
      <span className="material-symbols-outlined text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>
        timer
      </span>
      <span>{timeLeft}</span>
    </div>
  );
}

export function getPhantomDecayClass(expiresAt: string): string {
  const remaining = new Date(expiresAt).getTime() - Date.now();
  if (remaining <= 0) return "phantom-expired";
  const totalDuration = 24 * 60 * 60 * 1000;
  const pct = (remaining / totalDuration) * 100;
  if (pct > 50) return "phantom-fresh";
  if (pct > 15) return "phantom-fading";
  return "phantom-critical";
}
