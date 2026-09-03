"use client";

import { useComposer } from "./ComposerProvider";

export default function ComposerTrigger() {
  const { openComposer } = useComposer();

  return (
    <button
      onClick={openComposer}
      className="glass-card group relative mb-md block w-full overflow-hidden p-sm md:p-md cursor-pointer hover:bg-surface-container-low transition-colors duration-300 text-left"
    >
      <div className="absolute top-0 left-0 h-0.5 w-full bg-gradient-to-r from-transparent via-primary-fixed to-transparent opacity-50" />
      <div className="flex items-start gap-sm md:gap-md">
        <div
          className="aura-glyph shrink-0"
          style={{
            background:
              "radial-gradient(circle, rgba(207,92,255,0.8) 0%, rgba(207,92,255,0) 70%)",
            width: "32px",
            height: "32px"
          }}
        />
        <div className="flex-1">
          <div className="h-12 md:h-16 w-full rounded-none border-0 border-b-2 border-surface-container-highest bg-transparent py-1.5 md:py-2 font-label-mono text-label-mono text-on-surface-variant/50 transition-colors group-hover:border-primary-fixed">
            &gt; Input raw thought..._
          </div>
          <div className="mt-xs md:mt-sm flex items-center justify-between">
            <div className="flex gap-xs md:gap-sm">
              <div className="text-on-surface-variant transition-colors group-hover:text-tertiary-fixed">
                <span className="material-symbols-outlined text-[16px] md:text-[18px]">mic</span>
              </div>
              <div className="text-on-surface-variant transition-colors group-hover:text-tertiary-fixed">
                <span className="material-symbols-outlined text-[16px] md:text-[18px]">
                  graphic_eq
                </span>
              </div>
            </div>
            <div className="flex items-center gap-0.5 md:gap-1 font-label-mono text-label-mono uppercase text-primary transition-colors group-hover:text-primary-fixed">
              <span>OPEN COMPOSER</span>
              <span className="material-symbols-outlined text-xs md:text-sm">
                open_in_new
              </span>
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}
