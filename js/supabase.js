/* ==========================================
   OUR LITTLE WORLD
   SUPABASE CONNECTION
   ========================================== */

const SUPABASE_URL = "https://yzmfmizvctsvxnwfzaaf.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_x3PoxTwbcwVCxqUVU-JcgA_Kcd9OLpJ";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            autoRefreshToken: true,
            persistSession: true,
            detectSessionInUrl: true
        },
        realtime: {
            params: {
                eventsPerSecond: 10
            }
        }
    }
);

// Make the client available to other scripts.
window.supabaseClient = supabaseClient;

console.log("♡ OUR LITTLE WORLD connected to Supabase");
