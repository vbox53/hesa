const SUPABASE_URL = "https://vejjffplyayrayhxjben.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_5fGLjeQdETIn5zgowcNiSA_hqKi9M3pXvY8lE6DfZ1b4Wk"; // مفتاحك كامل

// هنا المتصفح بيقرا المكتبة بشكل صحيح بدون أي تعليق
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);