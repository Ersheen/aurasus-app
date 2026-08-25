import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/feed";

  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Cookie setting may fail in Server Components
            }
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    
    if (!error) {
      // After successful Google OAuth, get the user's email
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) {
        // Try to find an existing profile linked to this Google email
        const adminSupabase = createServerClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!,
          {
            cookies: {
              getAll() { return cookieStore.getAll(); },
              setAll() {},
            },
          }
        );
        
        const { data: existingProfile } = await adminSupabase
          .from("profiles")
          .select("user_id")
          .eq("google_email", user.email)
          .single();

        if (existingProfile && existingProfile.user_id !== user.id) {
          // This Google email is linked to a different Supabase user
          // That's fine — the OAuth created a new user, but the profile
          // belongs to the old user. We need to update the profile's user_id
          // to the new Google-authenticated user.
          // Actually, for simplicity, just redirect to feed. The AuthProvider
          // will handle re-linking via the lookupProfileByGoogleEmail action.
        }
      }
      
      return NextResponse.redirect(`${origin}${next}`);
    }

    // If code exchange failed, log and redirect
    console.error("Auth callback error:", error?.message);
    return NextResponse.redirect(`${origin}/auth/auth-code-error`);
  }

  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}