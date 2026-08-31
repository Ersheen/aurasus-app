import Link from "next/link";

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-md py-xl">
      <h1 className="font-headline-xl text-headline-lg-mobile font-bold tracking-tighter text-primary uppercase md:text-headline-xl mb-md">
        Terms &amp; Conditions
      </h1>
      <p className="font-label-mono text-label-mono text-on-surface-variant mb-lg">
        Last updated: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
      </p>

      <div className="space-y-lg font-body-md text-on-surface leading-relaxed">
        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">1. Acceptance</h2>
          <p className="text-on-surface-variant">
            By using AURASUS, you agree to these terms. If you do not agree, do not use the platform.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">2. Platform Description</h2>
          <p className="text-on-surface-variant">
            AURASUS is an anonymous sealed social feed. Users can post text and voice stories,
            react to content, and follow other users — all while maintaining anonymity.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">3. User Conduct</h2>
          <p className="text-on-surface-variant mb-2">You agree NOT to:</p>
          <ul className="list-disc list-inside text-on-surface-variant space-y-1">
            <li>Post content that is illegal, hateful, or promotes violence</li>
            <li>Spam or flood the feed with repetitive content</li>
            <li>Attempt to deanonymize other users</li>
            <li>Abuse or exploit platform features</li>
            <li>Use automated tools (bots) to interact with the platform</li>
            <li>Impersonate other users or entities</li>
          </ul>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">4. Content Ownership</h2>
          <p className="text-on-surface-variant">
            You retain ownership of content you post. By posting, you grant AURASUS a license to
            display your content on the platform. You can delete your stories at any time.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">5. Anonymity &amp; Limitations</h2>
          <p className="text-on-surface-variant">
            While we design for anonymity, we cannot guarantee absolute anonymity. Server logs,
            legal requests, or technical vulnerabilities could theoretically compromise anonymity.
            Use the platform with this understanding.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">6. Account Termination</h2>
          <p className="text-on-surface-variant">
            We reserve the right to suspend or terminate accounts that violate these terms.
            Anonymous accounts have no guaranteed persistence — sign out means data loss.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">7. Disclaimer</h2>
          <p className="text-on-surface-variant">
            AURASUS is provided &quot;as is&quot; without warranties. We are not responsible for
            any damages arising from your use of the platform.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">8. Changes</h2>
          <p className="text-on-surface-variant">
            We may update these terms at any time. Continued use constitutes acceptance of changes.
          </p>
        </section>
      </div>

      <div className="mt-xl pt-lg border-t border-outline-variant/30">
        <Link href="/feed" className="font-label-mono text-label-mono text-primary hover:text-primary/80 transition-colors">
          ← Back to AURASUS
        </Link>
      </div>
    </div>
  );
}
