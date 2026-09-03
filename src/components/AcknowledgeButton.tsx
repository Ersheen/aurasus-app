"use client";

import { useState } from "react";
import { acknowledgePostAction } from "@/src/app/actions";

export default function AcknowledgeButton({
  storyId,
  initialCount,
  initialAcknowledged,
}: {
  storyId: string;
  initialCount: number;
  initialAcknowledged: boolean;
}) {
  const [acknowledged, setAcknowledged] = useState(initialAcknowledged);
  const [count, setCount] = useState(initialCount);
  const [loading, setLoading] = useState(false);

  const handleAcknowledge = async () => {
    if (loading) return;
    
    // Optimistic update
    const wasAcknowledged = acknowledged;
    setAcknowledged(!wasAcknowledged);
    setCount((prev) => prev + (wasAcknowledged ? -1 : 1));
    setLoading(true);

    try {
      await acknowledgePostAction(storyId);
    } catch (error) {
      // Revert optimistic update on failure
      setAcknowledged(wasAcknowledged);
      setCount((prev) => prev + (wasAcknowledged ? 1 : -1));
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleAcknowledge}
      disabled={loading}
      className={`mt-xs md:mt-md flex items-center gap-xs rounded-full px-xs py-0.5 md:px-sm md:py-xs font-label-mono text-xs md:text-xs uppercase tracking-wider transition-colors ${
        acknowledged
          ? "bg-brand-cyan text-black"
          : "border border-brand-cyan text-brand-cyan hover:bg-brand-cyan/10"
      }`}
    >
      <span className="material-symbols-outlined text-[14px] md:text-[16px]">
        {acknowledged ? "check_circle" : "radio_button_unchecked"}
      </span>
      <span className="hidden xs:inline md:inline">{acknowledged ? "Acked ✓" : "Ack"}</span>
      <span className="xs:hidden md:inline">Ack</span>
      <span className="ml-0.5 md:ml-xs rounded bg-black/10 px-1 py-0.5 text-[10px] md:text-[10px]">
        {count}
      </span>
    </button>
  );
}
