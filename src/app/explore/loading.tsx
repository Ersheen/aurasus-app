"use client";

export default function ExploreLoading() {
  return (
    <div className="min-h-screen bg-[#131313] p-4 md:p-8 animate-pulse">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="h-10 w-48 bg-surface-container rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card p-4 rounded-2xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-10 w-10 rounded-full bg-surface-container" />
                <div className="h-4 w-24 bg-surface-container rounded" />
              </div>
              <div className="h-4 w-full bg-surface-container rounded mb-2" />
              <div className="h-4 w-3/4 bg-surface-container rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}