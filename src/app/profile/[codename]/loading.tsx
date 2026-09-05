"use client";

export default function ProfileLoading() {
  return (
    <div className="min-h-screen bg-[#131313] text-[#e5e2e1] p-4 md:p-8 animate-pulse">
      <div className="max-w-4xl mx-auto flex flex-col gap-6 md:gap-8">
        <div className="glass-card p-6 md:p-8 rounded-3xl relative overflow-hidden flex flex-col items-center text-center border border-brand-cyan/20">
          <div className="mb-6 p-2 rounded-full">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-surface-container" />
          </div>
          <div className="h-8 w-48 bg-surface-container rounded mb-2" />
          <div className="h-4 w-64 bg-surface-container rounded mb-6" />
          <div className="flex gap-4 md:gap-8 flex-wrap justify-center">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className="h-6 w-8 bg-surface-container rounded" />
                <div className="h-3 w-12 bg-surface-container rounded" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="glass-card p-md">
              <div className="flex items-start gap-md">
                <div className="h-8 w-8 rounded-full bg-surface-container shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-24 bg-surface-container rounded" />
                  <div className="h-4 w-full bg-surface-container rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}