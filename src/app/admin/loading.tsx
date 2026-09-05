"use client";

export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-[#131313] p-4 md:p-8 animate-pulse">
      <div className="h-10 w-64 bg-surface-container rounded mb-6" />
      <div className="glass-card p-4 md:p-6 border-brand-cyan/30 mb-6">
        <div className="h-6 w-40 bg-surface-container rounded mb-4" />
        <div className="h-24 w-full bg-surface-container rounded mb-4" />
        <div className="h-8 w-32 bg-surface-container rounded" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-4 md:p-6">
          <div className="h-6 w-32 bg-surface-container rounded mb-4" />
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 w-full bg-surface-container rounded" />
            ))}
          </div>
        </div>
        <div className="glass-card p-4 md:p-6">
          <div className="h-6 w-32 bg-surface-container rounded mb-4" />
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 w-full bg-surface-container rounded" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}