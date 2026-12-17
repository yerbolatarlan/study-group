/* Supabase connection.
 * Leave both empty to run in demo mode (no accounts, demo friends and groups).
 * Find the values in Supabase: Project Settings > API (Project URL and the "anon public" key).
 * The anon key is meant to be public: Row Level Security in supabase/schema.sql protects the data.
 * Never put the "service_role" key here. */
window.SG = window.SG || {};
SG.CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
};
