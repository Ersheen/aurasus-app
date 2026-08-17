import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function testQuery() {
  const { data, error } = await supabase.from("stories").select("id, author_id, content, created_at, author_hash").order('created_at', { ascending: false }).limit(5);
  console.log("Recent stories:", data);
}

testQuery();
