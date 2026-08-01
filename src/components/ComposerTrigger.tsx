"use client";

import { useComposer } from "./ComposerProvider";

export default function ComposerTrigger() {
  const { openComposer } = useComposer();

  return (
    <button
      onClick={openComposer}
      className="glass-card group relative mb-md block w-full overflow-hidden p-md cursor-pointer hover:bg-surface-container-low transition-colors duration-300 text-left"
    >
      <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-transparent via-primary-fixed to-transparent opacity-50" />
      <div className="flex items-start gap-md">
        <div
          className="aura-glyph shrink-0"
          style={{
            background:
              "radial-gradient(circle, rgba(207,92,255,0.8) 0%, rgba(207,92,255,0) 70%)",
          }}
        />
        <div className="flex-1">
          <div className="h-16 w-full rounded-none border-0 border-b-2 border-surface-container-highest bg-transparent py-2 font-label-mono text-label-mono text-on-surface-variant/50 transition-colors group-hover:border-primary-fixed">
            &gt; Input raw thought..._
          </div>
          <div className="mt-sm flex items-center justify-between">
            <div className="flex gap-sm">
              <div className="text-on-surface-variant transition-colors group-hover:text-tertiary-fixed">
                <span className="material-symbols-outlined">mic</span>
              </div>
              <div className="text-on-surface-variant transition-colors group-hover:text-tertiary-fixed">
                <span className="material-symbols-outlined">
                  graphic_eq
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 font-label-mono text-label-mono uppercase text-primary transition-colors group-hover:text-primary-fixed">
              OPEN COMPOSER{" "}
              <span className="material-symbols-outlined text-sm">
                open_in_new
              </span>
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}
