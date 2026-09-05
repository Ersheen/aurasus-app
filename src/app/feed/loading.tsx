"use client";

export default function FeedLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl px-md py-lg animate-pulse">
      <div className="mb-lg">
        <div className="h-10 w-32 bg-surface-container rounded mb-2" />
        <div className="h-4 w-64 bg-surface-container rounded" />
      </div>
      <div className="glass-card p-md mb-md">
        <div className="flex items-center gap-md">
          <div className="h-10 w-10 rounded-full bg-surface-container" />
          <div className="flex-1 h-10 bg-surface-container rounded-full" />
        </div>
      </div>
      {[1, 2, 3].map((i) => (
        <div key={i} className="glass-card p-md mb-md">
          <div className="flex items-start gap-md">
            <div className="h-8 w-8 rounded-full bg-surface-container shrink-0" />
            <div className="flex-1 space-y-3">
              <div className="h-4 w-24 bg-surface-container rounded" />
              <div className="h-4 w-full bg-surface-container rounded" />
              <div className="h-4 w-3/4 bg-surface-container rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}