// Ustawienia gry Krillion BCC.
// supabaseUrl / supabaseKey: zostaw puste, żeby grać offline (bez rankingu i bez zapisu odpowiedzi).
//   supabaseUrl – Project URL z Supabase, np. "https://abcd1234.supabase.co"
//   supabaseKey – klucz "publishable" (sb_publishable_…) albo "anon public" (eyJ…). Jest publiczny z założenia.
//   NIGDY nie wklejaj tu klucza "secret" ani "service_role".
// liveTiers: false = poziomy zostają takie, jak ustawiliśmy (faza testowa: zbieramy odpowiedzi i potem je przeglądamy).
//            true  = poziomy same się przesuwają według tego, co ludzie wpisują.
// oneRoundPerDay: true = na jednym urządzeniu można zagrać jedną rundę dziennie (każdą rundę tylko raz).
window.KRILLION_CONFIG = {
  supabaseUrl: "",
  supabaseKey: "",
  liveTiers: false,
  oneRoundPerDay: true,
  countdown: 3
};
