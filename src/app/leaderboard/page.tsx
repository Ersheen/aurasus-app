import { createClient } from "@/src/lib/supabase/server";
import Link from "next/link";

export const revalidate = 60; // Refresh every 60 seconds

export default async function LeaderboardPage() {
  const supabase = await createClient();

  // Fetch top 50 users from the gamification view
  const { data: rankings, error } = await supabase
    .from("user_scores")
    .select("*")
    .order("aura_score", { ascending: false })
    .limit(50);

  return (
    <div className="mx-auto w-full max-w-7xl px-md py-lg">
      {/* Header */}
      <div className="mb-lg">
        <h1 className="font-headline-xl text-headline-lg-mobile font-bold tracking-tighter text-primary uppercase md:text-headline-xl">
          Global Rankings
        </h1>
        <p className="mt-xs font-label-mono text-label-mono uppercase tracking-widest text-primary-fixed neon-text-glow">
          Cycle: #001A | Phase: Alpha
        </p>
      </div>

      {/* Leaderboard Table */}
      <div className="mt-xl flex flex-col gap-sm">
        {error ? (
          <div className="p-xl text-center font-label-mono text-error">
            &gt; ERROR: FAILED TO Reveal RANKINGS..._
          </div>
        ) : !rankings || rankings.length === 0 ? (
          <div className="p-xl text-center font-label-mono text-on-surface-variant">
            &gt; NO SCORE DATA FOUND IN DATABANK..._
          </div>
        ) : (
          <div className="glass-card overflow-hidden">
            <div className="grid grid-cols-12 gap-sm border-b border-[#262626] bg-[#1a1a1a] p-md font-label-mono text-label-mono uppercase tracking-widest text-on-surface-variant">
              <div className="col-span-2 md:col-span-1">RANK</div>
              <div className="col-span-6 md:col-span-5">ALIAS</div>
              <div className="col-span-4 md:col-span-3 text-right">AURASCORE</div>
              <div className="col-span-0 hidden md:col-span-3 md:flex items-center justify-end">POSTS</div>
            </div>
            
            <div className="flex flex-col divide-y divide-[#262626]">
              {rankings.map((user, index) => {
                const isTop3 = index < 3;
                const codename = user.latest_alias ? user.latest_alias.replace('@', '') : 'anon_unknown';
                return (
                  <Link 
                    href={`/profile/${codename}`}
                    key={user.latest_alias}
                    className={`grid grid-cols-12 gap-sm items-center p-md font-label-mono transition-colors hover:bg-surface-container-high cursor-pointer ${
                      index === 0 ? "text-primary-fixed" : 
                      index === 1 ? "text-tertiary-fixed" : 
                      index === 2 ? "text-secondary-fixed" : "text-on-surface"
                    }`}
                  >
                    <div className="col-span-2 md:col-span-1 text-lg font-bold">
                      #{index + 1}
                    </div>
                    <div className="col-span-6 md:col-span-5 truncate font-body-sm">
                      {user.latest_alias || "@anon_unknown"}
                      {isTop3 && (
                        <span className="ml-2 inline-block material-symbols-outlined text-[14px] align-middle">
                          stars
                        </span>
                      )}
                    </div>
                    <div className="col-span-4 md:col-span-3 text-right font-bold tracking-widest">
                      {user.aura_score.toLocaleString()}
                    </div>
                    <div className="col-span-0 hidden md:col-span-3 md:flex items-center justify-end text-on-surface-variant">
                      {user.total_stories}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
