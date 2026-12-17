// Krillion BCC – konfiguracja bazy (Supabase). Klucz "publishable" jest publiczny z założenia;
// tabele są zamknięte (RLS), gra korzysta wyłącznie z funkcji RPC.
window.KRILLION_CONFIG = {
  supabaseUrl: "https://codanvfyagcfhcdzpxma.supabase.co",
  supabaseKey: "sb_publishable_3WrDch70NGTfkzantuVpRg_rPaCD2eC",
  liveTiers: false,        // true = poziomy liczone z odpowiedzi graczy
  oneRoundPerDay: true,
  countdown: 3
};
