"use client";

import { createContext, useContext, useState } from "react";
import StoryComposer from "./StoryComposer";

type ComposerContextType = {
  openComposer: () => void;
  closeComposer: () => void;
};

const ComposerContext = createContext<ComposerContextType | null>(null);

export function useComposer() {
  const ctx = useContext(ComposerContext);
  if (!ctx) throw new Error("useComposer must be used within ComposerProvider");
  return ctx;
}

export default function ComposerProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <ComposerContext.Provider value={{ openComposer: () => setIsOpen(true), closeComposer: () => setIsOpen(false) }}>
      {children}
      <StoryComposer isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </ComposerContext.Provider>
  );
}
