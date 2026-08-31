import Link from "next/link";

export default function PrivacyPolicy() {
  return (
    <div className="mx-auto max-w-3xl px-md py-xl">
      <h1 className="font-headline-xl text-headline-lg-mobile font-bold tracking-tighter text-primary uppercase md:text-headline-xl mb-md">
        Privacy Policy
      </h1>
      <p className="font-label-mono text-label-mono text-on-surface-variant mb-lg">
        Last updated: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
      </p>

      <div className="space-y-lg font-body-md text-on-surface leading-relaxed">
        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">1. Introduction</h2>
          <p className="text-on-surface-variant">
            AURASUS is an anonymous sealed social feed. We are committed to protecting your privacy.
            This policy explains how we handle your data when you use our platform.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">2. What We Collect</h2>
          <ul className="list-disc list-inside text-on-surface-variant space-y-2">
            <li><strong className="text-on-surface">Anonymous sessions:</strong> If you sign in anonymously, we generate a random user ID stored only in your browser. We cannot identify you.</li>
            <li><strong className="text-on-surface">Google account data:</strong> If you choose &quot;Continue with Google,&quot; we receive your Google email and name per OAuth. We do not store your email publicly.</li>
            <li><strong className="text-on-surface">Profile data:</strong> Your chosen codename, auto-generated avatar, and optional bio — all chosen by you.</li>
            <li><strong className="text-on-surface">Content:</strong> Stories you post, reactions you give, and profiles you follow.</li>
            <li><strong className="text-on-surface">Usage data:</strong> Basic analytics (page views, timestamps) for platform improvement.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">3. What We Do NOT Collect</h2>
          <ul className="list-disc list-inside text-on-surface-variant space-y-2">
            <li>Real names (unless you choose a codename that happens to be one)</li>
            <li>Location data</li>
            <li>Device fingerprints</li>
            <li>Browsing history outside AURASUS</li>
          </ul>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">4. Data Anonymity</h2>
          <p className="text-on-surface-variant">
            All stories and reactions are tied to cryptographic hashes, not your real identity.
            Even our administrators cannot link your posts to your account. Your codename and auto-generated
            avatar are the only public-facing identifiers.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">5. Data Retention</h2>
          <p className="text-on-surface-variant">
            Anonymous session data is deleted when you sign out. Profile and content data persists until
            you or an administrator deletes it. Phantom posts auto-delete after their timer expires.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">6. Third-Party Services</h2>
          <p className="text-on-surface-variant">
            We use Supabase for authentication and database hosting. Google OAuth is used solely for
            optional account linking. No advertising or tracking third parties are involved.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">7. Data Security</h2>
          <p className="text-on-surface-variant">
            We employ Row Level Security (RLS), encrypted connections (HTTPS), and access controls
            to protect your data. No system is 100% secure, but we take reasonable measures.
          </p>
        </section>

        <section>
          <h2 className="font-headline-lg text-lg font-bold text-primary mb-sm">8. Changes to This Policy</h2>
          <p className="text-on-surface-variant">
            We may update this policy. Significant changes will be announced on the platform.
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
