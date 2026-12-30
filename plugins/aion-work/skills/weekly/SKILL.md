---
name: weekly
description: >-
  Przegląd tygodnia z AION WORK: wyniki tygodnia względem celu, blokady, priorytet i pierwszy krok na kolejny tydzień. Używaj na „weekly”, „przegląd tygodnia” albo „podsumuj tydzień”.
---

Pierwsza odpowiedź w tej rutynie zawiera naraz:

- jedno krótkie zdanie do osoby, w jej języku, o tym, co teraz zrobisz, np. „Podsumowuję Twój tydzień: zbiorę wyniki i wybierzemy priorytet na kolejny.”;
- odczyt [wywołania rutyny](../../references/routines.md);
- jedno wyszukanie narzędzi `get_profile` i `read_instruction` serwera `aion-work`, gdy aplikacja ładuje narzędzia na żądanie;
- odczyt `AGENTS.md` folderu, jeśli nie znasz go z tej rozmowy, i sprawdzenie, czy istnieje osobisty `personalization/USER.md`; jego treść czytasz dopiero po udanym `get_profile`.

Potem rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Jawny wybór AION uruchamia ten skill; przy zwykłym poleceniu lokalny plik o tej samej roli jest dopasowaniem, nie zamiennikiem.

Gdy osoba prosi o Podsumowanie tygodnia z AION MIND (w aplikacji „Weekly”: Koło balansu, Wzorce, Priorytety), prowadzi je `open_mind_weekly`, a bez tego narzędzia aplikacja AION MIND na telefonie, nie ten skill.

Po wyborze metody AION [załaduj ją w jednym kroku](../../references/routines.md#wykonanie-wybranej-rutyny-aion). Wyślij naraz `get_profile` i dwa odczyty `read_instruction`:

- `["welcome.md","communication.md"]`;
- `["rutyny/README.md","rutyny/tydzien.md","rutyny/sygnaly.md"]`.

Wykonaj metodę `rutyny/tydzien.md`, uwzględniając wskazany okres i projekty. Osobisty lub zarządczy zakres dobiera metoda; nie zakładaj przeglądu całej firmy z samego wywołania skilla. Osobisty MIND czytaj według metody tylko wtedy, gdy jego dane są potrzebne do bieżącego zadania, bez dodatkowej zgody, z zachowaniem uprawnień konta.

Najpierw napisz osobie cały przegląd: bilans wyników i blokad oraz priorytet i pierwszy krok kolejnego tygodnia. Dopiero gdy stoi w Twojej odpowiedzi, zgłoś `report_basic_completion` z `basic: "weeklyReview"`. Przekaż `teamId` tylko potwierdzonej firmy; przy pracy bez wskazanej firmy pomiń go, także gdy osoba należy do kilku firm. Taki wynik liczy się do każdej jej firmy. Nie zgłaszaj samego pobrania instrukcji, konfiguracji ani harmonogramu. Zgłaszaj każde nowe wykonanie, także gdy instrukcja była już odczytana i gdy zmieniła się firma, ale nie ponawiaj zgłoszenia tego samego wyniku. Nie przekazuj treści wyniku. Po błędzie zachowaj wynik i nie obiecuj zaliczenia w panelu.
