---
name: evening
description: >-
  Koniec dnia z AION WORK: podsumuj wyniki i otwarte sprawy, wybierz start na jutro. Po ustawieniu osobistym także retrospektywa poprawek i propozycje własnych skilli. Używaj na „evening”, „koniec dnia” albo „zamknij dzień”.
---

Pierwsza odpowiedź w tej rutynie zawiera naraz:

- jedno krótkie zdanie do osoby, w jej języku, o tym, co teraz zrobisz, np. „Zamykam dzień: zbiorę wyniki i wybierzemy start na jutro.”;
- odczyt [wywołania rutyny](../../references/routines.md);
- jedno wyszukanie narzędzi `get_profile` i `read_instruction` serwera `aion-work`, gdy aplikacja ładuje narzędzia na żądanie;
- odczyt `AGENTS.md` folderu, jeśli nie znasz go z tej rozmowy, i sprawdzenie, czy istnieje osobisty `personalization/USER.md`; jego treść czytasz dopiero po udanym `get_profile`.

Potem rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Jawny wybór AION uruchamia ten skill; przy zwykłym poleceniu lokalny plik o tej samej roli jest dopasowaniem, nie zamiennikiem.

Po wyborze metody AION [załaduj ją w jednym kroku](../../references/routines.md#wykonanie-wybranej-rutyny-aion). Wyślij naraz `get_profile` i odczyty `read_instruction`:

- `["welcome.md","communication.md"]`;
- `["rutyny/README.md","rutyny/koniec-dnia.md"]`;
- gdy istnieje osobisty `personalization/USER.md`: `["rutyny/sygnaly.md","rutyny/wzorce-plikow.md#otwarte-projekty","rutyny/wzorce-plikow.md#dziennik","rutyny/wzorce-plikow.md#jedno-miejsce-na-każdy-rodzaj-zmiany","rutyny/wzorce-plikow.md#log-potencjalnych-skilli","rutyny/wzorce-plikow.md#odrzucone-propozycje"]`. Inną sekcję wzorców, np. „Własne skille”, pobierz dopiero wtedy, gdy tworzysz jej plik.

Wykonaj metodę końca dnia. Odczyt innych rozmów i synchronizacja osobistego repo wymagają wcześniej uzgodnionego zakresu opisanego w metodzie; samo wywołanie skilla go nie rozszerza.
