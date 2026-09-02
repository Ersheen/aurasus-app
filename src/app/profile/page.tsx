import { redirect } from "next/navigation";
import { createClient } from "@/src/lib/supabase/server";

export default async function ProfileIndex() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    // Look up the user's codename and redirect to their profile
    const { createClient: createAdminClient } = await import("@supabase/supabase-js");
    const admin = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const { data } = await admin
      .from("profiles")
      .select("codename")
      .eq("user_id", user.id)
      .single();
    if (data?.codename) {
      redirect(`/profile/${data.codename}`);
    }
  }
  redirect("/feed");
}
