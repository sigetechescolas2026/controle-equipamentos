// Preencha com os dados públicos do seu projeto no Supabase (Settings > API)
const SUPABASE_URL = 'https://yfnwbokqwfajlmxkmwgk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_IkTlivlInQE6vUJw0ebXlQ_JCvusSYG';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
