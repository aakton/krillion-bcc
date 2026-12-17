# Krillion BCC

Fanowska gra w stylu Krilliona o treściach BCC. 3 rundy po 7 pytań, 25 sekund na każde pytanie.
Im rzadsza poprawna odpowiedź, tym więcej punktów i tym głębiej tonie odpowiedź
(Plankton 10 · Za sprytne 15 · Ławica 30 · Rzadkie 60 · Głęboka woda 85 · Jeden na Kryliona 100).

## Pliki

| Plik | Co to jest |
|---|---|
| `index.html` | wygląd gry (scena, HUD, karty) |
| `game.js` | przebieg gry: animacje, rundy, zapis wyników, panel autora |
| `engine.js` | dopasowanie odpowiedzi i autokorekta |
| `sprites.js` | grafiki pikselowe |
| `questions.js` | 21 pytań i wszystkie poprawne odpowiedzi (z aliasami po norwesku/angielsku) |
| `questions.json` | to samo w czytelnej formie, do przeglądania |
| `config.js` | ustawienia: baza Supabase, poziomy na żywo, jedna runda dziennie |
| `setup.sql` | skrypt zakładający bazę w Supabase |

## Uruchomienie (ok. 15 minut)

### 1. Baza – Supabase
1. Załóż projekt na supabase.com (region np. Frankfurt).
2. Otwórz `setup.sql`, **na samym dole zmień `ZMIEN-TO-HASLO` na własne hasło admina**.
3. Supabase → **SQL Editor → New query** → wklej całość → **Run**.
4. **Project Settings → API keys**: skopiuj *Project URL* i klucz *publishable* (`sb_publishable_…`) albo *anon public* (`eyJ…`).
5. Wklej je do `config.js`. Nigdy nie wklejaj klucza *secret* / *service_role*.

### 2. Strona – GitHub Pages
1. Na github.com utwórz publiczne repozytorium, np. `krillion-bcc`.
2. **Add file → Upload files** → wrzuć wszystkie pliki z tego folderu (z uzupełnionym `config.js`).
3. **Settings → Pages → Deploy from a branch → main / (root) → Save**.
4. Po minucie gra działa pod `https://TWOJA-NAZWA.github.io/krillion-bcc/`. Ten link wysyłasz znajomym.

## Zasady gry w tej wersji

- Imię jest wymagane (do rankingu).
- Każdą rundę można zagrać **raz**, i tylko **jedną rundę dziennie** (`oneRoundPerDay` w `config.js`).
  Pilnuje tego przeglądarka i baza (jedna runda na urządzenie).
- **Poziomy są na razie stałe** (`liveTiers: false`). Najpierw zbieramy odpowiedzi, potem razem je przeglądamy.
  Gdy ustawisz `liveTiers: true`, poziomy zaczną się same przesuwać według tego, ile osób podało daną odpowiedź.

## Autokorekta

- Wielkość liter, polskie i norweskie znaki oraz interpunkcja nie mają znaczenia.
- Gdy wpis jest **prawie** poprawny, napisany **po norwesku/angielsku** albo jest **częścią** tytułu, w polu pojawia się
  podświetlona podpowiedź po polsku. **Drugie naciśnięcie NURKUJ zatwierdza**, a pisanie dalej ją anuluje. Zegar cały czas leci.
- Przy bardzo ogólnym wpisie (np. „wiara”) podpowiada najbardziej oczywistą odpowiedź, a przy wpisie bliskim konkretnej rzadkiej odpowiedzi właśnie ją.
- Pytania o słowa z liter (BRUNSTAD, UKRYTE SKARBY) przyjmują tylko dokładne słowa.

## Odrzucone odpowiedzi i zgłoszenia

Na końcu rundy gracz widzi swoje odrzucone odpowiedzi i może kliknąć **„Ta odpowiedź powinna się liczyć”**.

## Panel autora

Dopisz `?admin` do adresu gry i wpisz hasło admina z `setup.sql`. Zobaczysz:
- ile razy padała każda odpowiedź i jaki poziom wyszedłby z danych,
- odrzucone wpisy i zgłoszenia,
- przycisk **„Pobierz wszystkie odpowiedzi (CSV)”**. Ten plik możesz potem dać Claude’owi do analizy.

Do testów na własnym urządzeniu: `?reset` czyści Twoje lokalne wyniki. Baza i tak zapisze tylko pierwsze podejście do każdej rundy.

## Źródła pytań

BMM (podcast „Od Kårego”, wykonawcy i mówcy ze wszystkich nagrań, podcasty), BCC Media (120 programów, wieczory tematyczne BUK,
filmy dla dzieci, języki, strona główna), Hidden Treasures (autorzy polskich numerów, książki), Hidden Treasures Music na Spotify,
bcc.no (kraje i zbory) oraz Samvirk (umowy hotelowe).
Pytania i poziomy startowe można zmieniać w `zrodla-pytan/build.py` albo poprosić o to Claude’a.
