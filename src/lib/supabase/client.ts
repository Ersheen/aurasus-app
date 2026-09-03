import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  // Use anon key that should have anonymous sign-in enabled
  // This is the key that allows unauthenticated users to sign in anonymously
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  if (!url || !anonKey) {
    console.error("Missing Supabase environment variables for client creation");
  }
  
  return createBrowserClient(url || '', anonKey || '');
}