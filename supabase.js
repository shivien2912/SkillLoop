// SkillLoop Supabase connection
const SUPABASE_URL = "https://eppoortpriczmejawctd.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_hTA-su65sslgTxeMs3vc2w_0Mmv71M2";

if (!window.supabase || typeof window.supabase.createClient !== "function") {
  console.error("Supabase library did not load. Check your internet connection and the CDN script in index.html.");
  window.skillLoopSupabase = null;
} else {
  window.skillLoopSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
  // Alias retained for compatibility with any earlier SkillLoop code.
  window.client = window.skillLoopSupabase;
  console.log("SkillLoop connected to Supabase!");
}
