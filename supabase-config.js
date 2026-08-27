const SUPABASE_URL = 'https://uelgyprvcsyvyjigsqyz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_EaeORlEjLqoxXL8QbLr4Rw_XWLrTKMb';

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);