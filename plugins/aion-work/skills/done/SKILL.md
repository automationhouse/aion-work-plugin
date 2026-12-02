---
name: done
description: >-
  Done z AION WORK: zamknij sesję po bloku pracy. Zapisuje wyniki, decyzje i punkt wznowienia, wysyła zmiany sesji na GitHub, a po ustawieniu osobistym dopisuje robotę, która wraca, i przy powtórce proponuje własny skill. Używaj na „done”, „zamknij sesję” albo „kończymy”.
---

Pierwsza odpowiedź w tej rutynie zawiera naraz:

- jedno krótkie zdanie do osoby, w jej języku, o tym, co teraz zrobisz, np. „Zamykam sesję: zbiorę wyniki i pokażę, co zapisać.”;
- odczyt [wywołania rutyny](../../references/routines.md);
- jedno wyszukanie narzędzi `get_profile` i `read_instruction` serwera `aion-work`, gdy aplikacja ładuje narzędzia na żądanie;
- odczyt `AGENTS.md` folderu, jeśli nie znasz go z tej rozmowy, i sprawdzenie, czy istnieje osobisty `personalization/USER.md`; jego treść czytasz dopiero po udanym `get_profile`.

Potem rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Jawny wybór AION uruchamia ten skill; przy zwykłym poleceniu lokalny plik o tej samej roli jest dopasowaniem, nie zamiennikiem.

Po wyborze metody AION [załaduj ją w jednym kroku](../../references/routines.md#wykonanie-wybranej-rutyny-aion). Wyślij naraz `get_profile` i dwa odczyty `read_instruction`:

- `["welcome.md","communication.md"]`;
- `["rutyny/koniec-dnia.md#zamknięcie-sesji-po-bloku-pracy","rutyny/README.md#ustawienia-domyślne","repository.md#synchronizacja-z-github"]`, a gdy istnieje osobisty `personalization/USER.md`, w tym samym odczycie także `"rutyny/wzorce-plikow.md#otwarte-projekty"`, `"rutyny/wzorce-plikow.md#dziennik"` i `"rutyny/wzorce-plikow.md#log-potencjalnych-skilli"`.

Wykonaj wyłącznie sekcję „Zamknięcie sesji po bloku pracy”; całego `rutyny/koniec-dnia.md` i `rutyny/README.md` nie pobieraj. Dotyczy bieżącej rozmowy: nie uruchamiaj pełnego końca dnia, przeglądu innych rozmów ani wieczornej retrospektywy. Pliki zatwierdzone w tej sesji wyślij tylko według kroku wysyłki tej sekcji i `repository.md#synchronizacja-z-github`; gdy sekcja nie ma kroku wysyłki albo tej części `repository.md` nie da się pobrać, nic nie wysyłaj i powiedz, co zostało lokalnie. Zakończ wynikiem wskazanym w tej sekcji.
