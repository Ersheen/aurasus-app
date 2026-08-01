"use client";

import { useState } from "react";
import { toggleFollowAction } from "@/src/app/actions";

interface FollowButtonProps {
  targetUserId: string;
  initialIsFollowing: boolean;
  followerCount: number;
}

export default function FollowButton({ targetUserId, initialIsFollowing }: FollowButtonProps) {
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [isHovering, setIsHovering] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const handleToggle = async () => {
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 300);
    
    setIsFollowing(!isFollowing);
    try {
      await toggleFollowAction(targetUserId);
    } catch (e) {
      setIsFollowing(isFollowing); // Revert on fail
    }
  };

  return (
    <button
      onClick={handleToggle}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      className={`relative overflow-hidden font-bold rounded-full px-6 py-2 transition-all duration-300 font-label-mono uppercase tracking-wider text-sm
        ${isAnimating ? "scale-95" : "scale-100"}
        ${isFollowing 
          ? "border-2 border-brand-cyan text-brand-cyan hover:border-red-500 hover:text-red-500 bg-transparent" 
          : "bg-brand-cyan text-[#131313] hover:shadow-[0_0_15px_rgba(0,240,255,0.6)]"
        }
      `}
    >
      <span className="relative z-10">
        {isFollowing ? (isHovering ? "Unfollow" : "Following") : "Follow"}
      </span>
    </button>
  );
}
