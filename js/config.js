/* Supabase connection.
 * Leave both empty to run in demo mode (no accounts, demo friends and groups).
 * Find the values in Supabase: Project Settings > API (Project URL and the publishable / "anon public" key).
 * This key is meant to be public: Row Level Security in supabase/schema.sql protects the data.
 * Never put the "service_role" / "secret" key here. */
window.SG = window.SG || {};
SG.CONFIG = {
  supabaseUrl: 'https://hkwtdwhyuxiusisovyjo.supabase.co',
  supabaseAnonKey: 'sb_publishable_w8zCWdrZnBgX7o5NyHV2ig_1zKhN41T',
};
