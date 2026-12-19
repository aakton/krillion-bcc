# Krillion BCC

Fanowska, nieoficjalna gra w stylu Krillion: 7 pytań, 25 sekund na każde, im rzadsza poprawna odpowiedź, tym głębiej nurkujesz.

- **Jedna runda dziennie dla wszystkich.** Nowa runda startuje o północy czasu polskiego (`rounds/RRRR-MM-DD.json`).
- **Bez logowania i bez rankingu.** Wynik zapisuje się w przeglądarce gracza. Odpowiedzi trafiają anonimowo do bazy (Supabase), żeby liczyć statystyki („lepszy niż X% graczy”) i przeglądać zgłoszenia.
- **Panel autora:** `?admin` (hasło w tabeli `admin_config`). Tam są statystyki, zgłoszone odpowiedzi, zgłoszone błędy, eksport CSV i tryb testowy (dowolny dzień, wyniki nie są zapisywane).
- `?reset` czyści wyniki zapisane w tej przeglądarce.

Pytania pochodzą z BMM, Hidden Treasures, BCC Media, bcc.no, oslofjord.com, Samvirk, z Biblii i z wiedzy ogólnej. Popularność odpowiedzi (poziomy od Planktonu do „Jednego na Kryliona”) jest ustalona z góry: z częstości słów w języku polskim, z liczby nagrań na BMM i artykułów, a na końcu ręcznie.
