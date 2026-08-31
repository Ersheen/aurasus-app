"use client";

import { useState } from "react";
import { toggleFollowAction } from "@/src/app/actions";

interface FollowButtonProps {
  targetCodename: string;
  initialIsFollowing: boolean;
  followerCount: number;
}

export default function FollowButton({ targetCodename, initialIsFollowing }: FollowButtonProps) {
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [isHovering, setIsHovering] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleToggle = async () => {
    if (isAnimating) return;
    
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 300);
    
    const previousState = isFollowing;
    setIsFollowing(!isFollowing);
    setError(null);
    
    try {
      await toggleFollowAction(targetCodename);
    } catch (e) {
      setIsFollowing(previousState); // Revert on fail
      setError(e instanceof Error ? e.message : "Failed to update follow status");
    }
  };

  return (
    <div className="relative">
      <button
        onClick={handleToggle}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        disabled={isAnimating}
        className={`relative overflow-hidden font-bold rounded-full px-6 py-2 transition-all duration-300 font-label-mono uppercase tracking-wider text-sm
          ${isAnimating ? "scale-95" : "scale-100"}
          ${isFollowing 
            ? "border-2 border-brand-cyan text-brand-cyan hover:border-red-500 hover:text-red-500 bg-transparent" 
            : "bg-brand-cyan text-[#131313] hover:shadow-[0_0_15px_rgba(0,240,255,0.6)]"
          }
        `}
      >
        <span className="relative z-10">
          {isFollowing ? (isHovering ? "Unstalk" : "Stalking") : "Stalk"}
        </span>
      </button>
      {error && (
        <div className="absolute -bottom-5 left-0 right-0 text-center">
          <span className="text-[10px] text-error font-label-data bg-error/10 px-2 py-0.5 rounded">
            {error}
          </span>
        </div>
      )}
    </div>
  );
}
