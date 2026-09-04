"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import toast from "react-hot-toast";
import ReactionBar, { ReactionCount } from "./ReactionBar";
import ProfileCard from "./ProfileCard";
import PhantomTimer, { getPhantomDecayClass } from "./PhantomTimer";
import SealedText from "./SealedText";
import SignalFlare from "./SignalFlare";
import AcknowledgeButton from "./AcknowledgeButton";
import { deleteStoryAction } from "@/src/app/actions";

export type AuraColor = "primary" | "secondary" | "tertiary" | "error" | "brand";

const AURA_COLORS: Record<AuraColor, { gradient: string; hex: string }> = {
  primary: {
    gradient: "radial-gradient(circle, rgba(188,255,0,0.8) 0%, rgba(188,255,0,0) 70%)",
    hex: "text-primary-fixed-dim",
  },
  secondary: {
    gradient: "radial-gradient(circle, rgba(207,92,255,0.8) 0%, rgba(207,92,255,0) 70%)",
    hex: "text-secondary-container",
  },
  tertiary: {
    gradient: "radial-gradient(circle, rgba(0,219,233,0.8) 0%, rgba(0,219,233,0) 70%)",
    hex: "text-tertiary-fixed-dim",
  },
  error: {
    gradient: "radial-gradient(circle, rgba(255,180,171,0.8) 0%, rgba(255,180,171,0) 70%)",
    hex: "text-error",
  },
  brand: {
    gradient: "radial-gradient(circle, rgba(0,240,255,0.8) 0%, rgba(0,240,255,0) 70%)",
    hex: "text-brand-cyan",
  },
};

export interface Comment {
  id: string;
  author_id: string;
  author_avatar?: string | null;
  content: string;
  created_at: string;
}

export interface Story {
  id: string;
  index: string;
  authorId: string; // @codename or @anon_xxxx
  authorAvatar?: string | null;
  authorAuraDominant?: string;
  timestamp: string;
  auraColor: AuraColor;
  type: "text" | "audio";
  content?: string;
  duration?: string;
  reactions: ReactionCount[];
  isMine?: boolean;
  isPhantom?: boolean;
  phantomExpiresAt?: string | null;
  isSealed?: boolean;
  RevealThreshold?: number;
  signalFlare?: "none" | "warm" | "hot" | "supernova";
  isAdminPost?: boolean;
  imageUrl?: string | null;
  comments?: Comment[];
}

export default function StoryCard({ story }: { story: Story }) {
  const colorConfig = AURA_COLORS[story.auraColor] || AURA_COLORS.primary;
  const rawCodename = story.authorId.startsWith("@") ? story.authorId.slice(1) : story.authorId;
  const codename = story.isAdminPost ? "admin" : rawCodename;
  const profileLink = story.isAdminPost ? "/profile/admin" : "/profile/" + rawCodename;

  const [reactionCount, setReactionCount] = useState(() =>
    story.reactions.reduce((acc, r) => acc + r.count, 0)
  );

  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [localComments, setLocalComments] = useState<Comment[]>(story.comments || []);

  // Image popup modal state
  const [showImageModal, setShowImageModal] = useState(false);
  const [modalImageUrl, setModalImageUrl] = useState<string | null>(null);

  useEffect(() => {
    setReactionCount(story.reactions.reduce((acc, r) => acc + r.count, 0));
    setLocalComments(story.comments || []);
  }, [story.reactions, story.comments]);

  // Audio playback state
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      if (isFinite(audio.duration)) {
        setAudioDuration(audio.duration);
      }
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
    };
  }, []);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play();
      setIsPlaying(true);
    }
  };

  const formatPlaybackTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // Handle image click for mobile popup
  const handleImageClick = (e: React.MouseEvent, imageUrl: string) => {
    e.stopPropagation();
    setModalImageUrl(imageUrl);
    setShowImageModal(true);
  };

  if (isDeleted) return null;

  return (
    <>
      <SignalFlare flareLevel={story.signalFlare || "none"}>
        <article id={`story-${story.id}`} className={`glass-card group relative p-3 md:p-md transition-colors duration-300 hover:bg-surface-container-low ${story.isPhantom && story.phantomExpiresAt ? getPhantomDecayClass(story.phantomExpiresAt) : ""} ${story.isAdminPost ? "border-l-4 border-[#00f0ff] shadow-[0_0_30px_rgba(0,240,255,0.3)]" : ""}`}>
          {/* Index Badge */}
          <div className="absolute -left-2 top-4 origin-left -rotate-90 transform font-label-data text-label-data text-on-surface-variant/30 z-10 hidden md:block">
            {story.index}
          </div>

          <div className="flex gap-3 md:gap-md">
            {/* Avatar column - fixed width for alignment */}
            <div className="shrink-0">
              <ProfileCard
                codename={codename}
                avatarUrl={story.authorAvatar || null}
                auraDominant={story.authorAuraDominant || "primary"}
                size="sm"
                linkToProfile={true}
                profileUrl={profileLink}
              />
            </div>

            {/* Content column - flex-1 to fill remaining space */}
            <div className="flex-1 min-w-0 overflow-hidden">
              {/* Header row: meta badges left, timestamp/right actions right */}
              <div className="mb-0.5 md:mb-xs flex items-center justify-between min-w-0">
                <div className="flex items-center gap-1 min-w-0 flex-1">
                  {story.isAdminPost && (
                    <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-gradient-to-r from-brand-cyan to-brand-purple text-[#131313] tracking-wider shrink-0">ADMIN</span>
                  )}
                  {story.isMine && (
                    <span className="rounded bg-surface-container-highest px-1 py-0.5 text-[10px] uppercase text-on-surface-variant shrink-0">
                      (You)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-xs shrink-0">
                  {story.isPhantom && story.phantomExpiresAt && (
                    <PhantomTimer expiresAt={story.phantomExpiresAt} onExpired={() => {}} />
                  )}
                  <span className="font-label-data text-label-data text-on-surface-variant whitespace-nowrap">
                    {story.timestamp}
                  </span>
                  {story.isMine && (
                    <button
                      onClick={async () => {
                        if (isDeleting) return;
                        setIsDeleting(true);
                        
                        toast.promise(
                          deleteStoryAction(story.id),
                          {
                            loading: 'Deleting story...',
                            success: () => {
                              setIsDeleted(true);
                              return 'Story deleted';
                            },
                            error: 'Failed to delete story'
                          }
                        ).finally(() => {
                          if (!isDeleted) setIsDeleting(false);
                        });
                      }}
                      className={`ml-1 flex items-center justify-center transition-colors cursor-pointer ${isDeleting ? "text-on-surface-variant/50 cursor-not-allowed" : "text-on-surface-variant hover:text-error"}`}
                      aria-label="Delete story"
                      title="Delete story"
                      disabled={isDeleting}
                    >
                      <span className="material-symbols-outlined text-[14px] md:text-[16px]">delete</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Content section */}
              {story.type === "text" && story.content && (
                story.isSealed ? (
                  <SealedText
                    text={story.content}
                    reactionCount={reactionCount}
                    threshold={story.RevealThreshold || 10}
                  />
                ) : (
                  <div className="mb-2 md:mb-md">
                    <p className="font-body-sm md:font-body-md text-on-surface break-all whitespace-pre-wrap">
                      {story.content}
                    </p>
                    {story.imageUrl && (
                      <div 
                        className="mt-2 md:mt-4 rounded-lg overflow-hidden border border-brand-cyan/20 relative w-full h-auto max-h-[400px] md:max-h-[500px] cursor-pointer"
                        onClick={(e) => handleImageClick(e, story.imageUrl!)}
                      >
                        {story.imageUrl.match(/\.(mp4|webm|ogg)$/i) ? (
                          <video src={story.imageUrl} controls className="w-full h-auto object-contain max-h-[400px] md:max-h-[500px] bg-black/40" />
                        ) : (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={story.imageUrl} alt="Post attachment" className="w-full h-auto object-contain max-h-[400px] md:max-h-[500px] bg-black/40" />
                        )}
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                          <span className="material-symbols-outlined text-white text-2xl">zoom_in</span>
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}

              {story.type === "audio" && (
                <div className="relative mb-2 md:mb-md flex items-center gap-2 md:gap-md overflow-hidden border border-outline-variant/20 bg-surface-container-lowest p-2 md:p-sm">
                  {/* Decorative Glitch Background */}
                  <div
                    className="pointer-events-none absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        "url(\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9Im5vbmUiLz48cmVjdCB3aWR0aD0iMSIgaGVpZ2h0PSIxIiBmaWxsPSIjMzMzIi8+PC9zdmc+\")",
                    }}
                  />

                  {/* Hidden audio element */}
                  {story.content && (
                    <audio ref={audioRef} src={story.content} preload="metadata" />
                  )}

                  <button
                    onClick={togglePlayback}
                    className={`z-10 flex h-8 w-8 md:h-10 md:w-10 cursor-pointer items-center justify-center rounded-none border-2 bg-transparent transition-colors ${colorConfig.hex} border-current hover:bg-current hover:text-black shrink-0`}
                  >
                    <span
                      className="material-symbols-outlined text-[18px] md:text-[20px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {isPlaying ? "pause" : "play_arrow"}
                    </span>
                  </button>

                  <div className="z-10 flex h-6 md:h-8 flex-1 items-end gap-[2px] overflow-hidden">
                    {/* Visualizer bars */}
                    {[0.1, 0.3, 0.2, 0.5, 0.1, 0.4, 0.2, 0.6, 0.1, 0.3, 0.2, 0.5, 0.1, 0.4, 0.2].map(
                      (delay, i) => (
                        <div
                          key={i}
                          className="waveform-bar"
                          style={{
                            animationDelay: `${delay}s`,
                            height: `${Math.max(20, (delay * 100) % 100)}%`,
                            animationPlayState: isPlaying ? "running" : "paused",
                          }}
                        />
                      )
                    )}
                  </div>

                  <div className={`z-10 flex flex-col items-end font-label-data text-label-data ${colorConfig.hex}`}>
                    {isPlaying || currentTime > 0 ? (
                      <span>{formatPlaybackTime(currentTime)}</span>
                    ) : null}
                    <span>{story.duration || (audioDuration > 0 ? formatPlaybackTime(audioDuration) : "")}</span>
                  </div>
                </div>
              )}

              {/* Actions row: reactions on left, comments on right */}
              <div className="mt-2 md:mt-3 flex items-center justify-between">
                <div className="flex-1 min-w-0 overflow-hidden">
                  <ReactionBar
                    initialReactions={story.reactions}
                    storyId={story.id}
                    onReactionChange={setReactionCount}
                  />
                </div>
                <button
                  onClick={() => setIsCommentsOpen(!isCommentsOpen)}
                  className={`shrink-0 flex items-center gap-1.5 md:gap-2 px-2 py-1.5 md:px-2.5 md:py-1.5 rounded-full border transition-colors touch-manipulation ${isCommentsOpen ? 'bg-brand-cyan/20 border-brand-cyan text-brand-cyan' : 'bg-transparent border-white/10 text-white/50 hover:text-white/80'}`}
                >
                  <span className="material-symbols-outlined text-[14px] md:text-[16px]">chat_bubble</span>
                  <span className="text-[11px] md:text-[12px] font-label-mono">{localComments.length}</span>
                </button>
              </div>

              {/* Comments section */}
              {isCommentsOpen && (
                <div className="mt-3 md:mt-4 border-t border-white/5 pt-3 md:pt-4 space-y-3 animate-fade-in">
                  {localComments.length > 0 && (
                    <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-2">
                      {localComments.map(c => (
                        <div key={c.id} className="flex gap-2 text-sm items-start">
                          <span className="font-label-mono text-brand-cyan/80 shrink-0">{c.author_id}:</span>
                          <span className="text-white/80 break-words flex-1 text-xs md:text-sm mt-[2px]">{c.content}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <form action={async (formData) => {
                     const content = formData.get('content') as string;
                     if (!content?.trim()) return;
                     // Optimistic update
                     const tempComment: Comment = {
                       id: Date.now().toString(),
                       author_id: '@you', // temporary placeholder
                       content: content.trim(),
                       created_at: new Date().toISOString()
                     };
                     setLocalComments(prev => [...prev, tempComment]);
                     const form = document.getElementById(`comment-form-${story.id}`) as HTMLFormElement;
                     if (form) form.reset();
                     
                     const { addCommentAction } = await import("@/src/app/actions");
                     try {
                       await addCommentAction(story.id, content);
                     } catch (e) {
                       setLocalComments(prev => prev.filter(c => c.id !== tempComment.id));
                     }
                  }} id={`comment-form-${story.id}`} className="flex gap-2 md:gap-3 items-center">
                     <input name="content" type="text" placeholder="Type a comment..." required className="flex-1 min-w-0 bg-black/30 border border-white/10 rounded-full px-3 md:px-4 py-1.5 text-xs md:text-sm outline-none focus:border-brand-cyan/50 transition-colors" />
                     <button type="submit" className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest text-brand-cyan px-2 md:px-3 py-1 md:py-1.5 hover:bg-brand-cyan/10 rounded-full transition-colors shrink-0 border border-brand-cyan/30">Send</button>
                  </form>
                </div>
              )}

              {story.isAdminPost ? (
                <AcknowledgeButton
                  storyId={story.id}
                  initialCount={story.reactions.filter(r => r.type === 'acknowledged').reduce((a, r) => a + r.count, 0)}
                  initialAcknowledged={story.reactions.some(r => r.type === 'acknowledged' && r.userReacted)}
                />
              ) : null}
            </div>
          </div>
        </article>
      </SignalFlare>

      {/* Image Modal */}
      {showImageModal && modalImageUrl && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setShowImageModal(false)}
        >
          <div className="relative max-w-[90vw] max-h-[90vh] w-auto h-auto">
            {modalImageUrl.match(/\.(mp4|webm|ogg)$/i) ? (
              <video 
                src={modalImageUrl} 
                controls 
                className="max-w-[90vw] max-h-[90vh] w-auto h-auto object-contain"
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <img 
                src={modalImageUrl} 
                alt="Post attachment" 
                className="max-w-[90vw] max-h-[90vh] w-auto h-auto object-contain"
                onClick={(e) => e.stopPropagation()}
              />
            )}
            <button
              onClick={() => setShowImageModal(false)}
              className="absolute top-4 right-4 text-white hover:text-brand-cyan transition-colors"
            >
              <span className="material-symbols-outlined text-2xl">close</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}

  return (
    <SignalFlare flareLevel={story.signalFlare || "none"}>
      <article id={`story-${story.id}`} className={`glass-card group relative p-3 md:p-md transition-colors duration-300 hover:bg-surface-container-low ${story.isPhantom && story.phantomExpiresAt ? getPhantomDecayClass(story.phantomExpiresAt) : ""} ${story.isAdminPost ? "border-l-4 border-[#00f0ff] shadow-[0_0_30px_rgba(0,240,255,0.3)]" : ""}`}>
        {/* Index Badge */}
        <div className="absolute -left-2 top-4 origin-left -rotate-90 transform font-label-data text-label-data text-on-surface-variant/30 z-10 hidden md:block">
          {story.index}
        </div>

        <div className="flex gap-3 md:gap-md">
          {/* Avatar column - fixed width for alignment */}
          <div className="shrink-0">
            <ProfileCard
              codename={codename}
              avatarUrl={story.authorAvatar || null}
              auraDominant={story.authorAuraDominant || "primary"}
              size="sm"
              linkToProfile={true}
              profileUrl={profileLink}
            />
          </div>

          {/* Content column - flex-1 to fill remaining space */}
          <div className="flex-1 min-w-0 overflow-hidden">
            {/* Header row: meta badges left, timestamp/right actions right */}
            <div className="mb-0.5 md:mb-xs flex items-center justify-between min-w-0">
              <div className="flex items-center gap-1 min-w-0 flex-1">
                {story.isAdminPost && (
                  <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-gradient-to-r from-brand-cyan to-brand-purple text-[#131313] tracking-wider shrink-0">ADMIN</span>
                )}
                {story.isMine && (
                  <span className="rounded bg-surface-container-highest px-1 py-0.5 text-[10px] uppercase text-on-surface-variant shrink-0">
                    (You)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-xs shrink-0">
                {story.isPhantom && story.phantomExpiresAt && (
                  <PhantomTimer expiresAt={story.phantomExpiresAt} onExpired={() => {}} />
                )}
                <span className="font-label-data text-label-data text-on-surface-variant whitespace-nowrap">
                  {story.timestamp}
                </span>
                {story.isMine && (
                  <button
                    onClick={async () => {
                      if (isDeleting) return;
                      setIsDeleting(true);
                      
                      toast.promise(
                        deleteStoryAction(story.id),
                        {
                          loading: 'Deleting story...',
                          success: () => {
                            setIsDeleted(true);
                            return 'Story deleted';
                          },
                          error: 'Failed to delete story'
                        }
                      ).finally(() => {
                        if (!isDeleted) setIsDeleting(false);
                      });
                    }}
                    className={`ml-1 flex items-center justify-center transition-colors cursor-pointer ${isDeleting ? "text-on-surface-variant/50 cursor-not-allowed" : "text-on-surface-variant hover:text-error"}`}
                    aria-label="Delete story"
                    title="Delete story"
                    disabled={isDeleting}
                  >
                    <span className="material-symbols-outlined text-[14px] md:text-[16px]">delete</span>
                  </button>
                )}
              </div>
            </div>

            {/* Content section */}
            {story.type === "text" && story.content && (
              story.isSealed ? (
                <SealedText
                  text={story.content}
                  reactionCount={reactionCount}
                  threshold={story.RevealThreshold || 10}
                />
              ) : (
                <div className="mb-2 md:mb-md">
                  <p className="font-body-sm md:font-body-md text-on-surface break-all whitespace-pre-wrap">
                    {story.content}
                  </p>
                  {story.imageUrl && (
                    <div 
                      className="mt-2 md:mt-4 rounded-lg overflow-hidden border border-brand-cyan/20 relative w-full h-auto max-h-[400px] md:max-h-[500px] cursor-pointer"
                      onClick={() => setShowImageModal(true)}
                    >
                      {story.imageUrl.match(/\.(mp4|webm|ogg)$/i) ? (
                        <video src={story.imageUrl} controls className="w-full h-auto object-contain max-h-[400px] md:max-h-[500px] bg-black/40" />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={story.imageUrl} alt="Post attachment" className="w-full h-auto object-contain max-h-[400px] md:max-h-[500px] bg-black/40" />
                      )}
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                        <span className="material-symbols-outlined text-white text-2xl">zoom_in</span>
                      </div>
                    </div>
                  )}
                </div>
              )
            )}

            {story.type === "audio" && (
              <div className="relative mb-2 md:mb-md flex items-center gap-2 md:gap-md overflow-hidden border border-outline-variant/20 bg-surface-container-lowest p-2 md:p-sm">
                {/* Decorative Glitch Background */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      "url(\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9Im5vbmUiLz48cmVjdCB3aWR0aD0iMSIgaGVpZ2h0PSIxIiBmaWxsPSIjMzMzIi8+PC9zdmc+\")",
                  }}
                />

                {/* Hidden audio element */}
                {story.content && (
                  <audio ref={audioRef} src={story.content} preload="metadata" />
                )}

                <button
                  onClick={togglePlayback}
                  className={`z-10 flex h-8 w-8 md:h-10 md:w-10 cursor-pointer items-center justify-center rounded-none border-2 bg-transparent transition-colors ${colorConfig.hex} border-current hover:bg-current hover:text-black shrink-0`}
                >
                  <span
                    className="material-symbols-outlined text-[18px] md:text-[20px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {isPlaying ? "pause" : "play_arrow"}
                  </span>
                </button>

                <div className="z-10 flex h-6 md:h-8 flex-1 items-end gap-[2px] overflow-hidden">
                  {/* Visualizer bars */}
                  {[0.1, 0.3, 0.2, 0.5, 0.1, 0.4, 0.2, 0.6, 0.1, 0.3, 0.2, 0.5, 0.1, 0.4, 0.2].map(
                    (delay, i) => (
                      <div
                        key={i}
                        className="waveform-bar"
                        style={{
                          animationDelay: `${delay}s`,
                          height: `${Math.max(20, (delay * 100) % 100)}%`,
                          animationPlayState: isPlaying ? "running" : "paused",
                        }}
                      />
                    )
                  )}
                </div>

                <div className={`z-10 flex flex-col items-end font-label-data text-label-data ${colorConfig.hex}`}>
                  {isPlaying || currentTime > 0 ? (
                    <span>{formatPlaybackTime(currentTime)}</span>
                  ) : null}
                  <span>{story.duration || (audioDuration > 0 ? formatPlaybackTime(audioDuration) : "")}</span>
                </div>
              </div>
            )}

            {/* Actions row: reactions on left, comments on right */}
            <div className="mt-2 md:mt-3 flex items-center justify-between">
              <div className="flex-1 min-w-0 overflow-hidden">
                <ReactionBar
                  initialReactions={story.reactions}
                  storyId={story.id}
                  onReactionChange={setReactionCount}
                />
              </div>
              <button
                onClick={() => setIsCommentsOpen(!isCommentsOpen)}
                className={`shrink-0 flex items-center gap-1.5 md:gap-2 px-2 py-1.5 md:px-2.5 md:py-1.5 rounded-full border transition-colors touch-manipulation ${isCommentsOpen ? 'bg-brand-cyan/20 border-brand-cyan text-brand-cyan' : 'bg-transparent border-white/10 text-white/50 hover:text-white/80'}`}
              >
                <span className="material-symbols-outlined text-[14px] md:text-[16px]">chat_bubble</span>
                <span className="text-[11px] md:text-[12px] font-label-mono">{localComments.length}</span>
              </button>
            </div>

            {/* Comments section */}
            {isCommentsOpen && (
              <div className="mt-3 md:mt-4 border-t border-white/5 pt-3 md:pt-4 space-y-3 animate-fade-in">
                {localComments.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-2">
                    {localComments.map(c => (
                      <div key={c.id} className="flex gap-2 text-sm items-start">
                        <span className="font-label-mono text-brand-cyan/80 shrink-0">{c.author_id}:</span>
                        <span className="text-white/80 break-words flex-1 text-xs md:text-sm mt-[2px]">{c.content}</span>
                      </div>
                    ))}
                  </div>
                )}
                <form action={async (formData) => {
                   const content = formData.get('content') as string;
                   if (!content?.trim()) return;
                   // Optimistic update
                   const tempComment: Comment = {
                     id: Date.now().toString(),
                     author_id: '@you', // temporary placeholder
                     content: content.trim(),
                     created_at: new Date().toISOString()
                   };
                   setLocalComments(prev => [...prev, tempComment]);
                   const form = document.getElementById(`comment-form-${story.id}`) as HTMLFormElement;
                   if (form) form.reset();
                   
                   const { addCommentAction } = await import("@/src/app/actions");
                   try {
                     await addCommentAction(story.id, content);
                   } catch (e) {
                     setLocalComments(prev => prev.filter(c => c.id !== tempComment.id));
                   }
                }} id={`comment-form-${story.id}`} className="flex gap-2 md:gap-3 items-center">
                   <input name="content" type="text" placeholder="Type a comment..." required className="flex-1 min-w-0 bg-black/30 border border-white/10 rounded-full px-3 md:px-4 py-1.5 text-xs md:text-sm outline-none focus:border-brand-cyan/50 transition-colors" />
                   <button type="submit" className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest text-brand-cyan px-2 md:px-3 py-1 md:py-1.5 hover:bg-brand-cyan/10 rounded-full transition-colors shrink-0 border border-brand-cyan/30">Send</button>
                </form>
              </div>
            )}

            {story.isAdminPost ? (
              <AcknowledgeButton
                storyId={story.id}
                initialCount={story.reactions.filter(r => r.type === 'acknowledged').reduce((a, r) => a + r.count, 0)}
                initialAcknowledged={story.reactions.some(r => r.type === 'acknowledged' && r.userReacted)}
              />
            ) : null}
          </div>
        </div>
      </article>
    </SignalFlare>
  );
}