import { createClient } from '@supabase/supabase-js';


const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function testQuery() {
  const res = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/?apikey=" + process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const spec = await res.json();
  console.log("Tables:", Object.keys(spec.definitions || {}));
  if (spec.definitions && spec.definitions.stories) {
    console.log("Stories Schema:", Object.keys(spec.definitions.stories.properties));
  }
}

testQuery();
