---
name: morning
description: >-
  Poranek z AION WORK: ważne zmiany, priorytet dnia i pierwszy gotowy szkic. Używaj na „morning”, „poranek”, „zaplanuj mi dzień” albo „od czego dziś zacząć”.
---

Pierwsza odpowiedź w tej rutynie zawiera naraz:

- jedno krótkie zdanie do osoby, w jej języku, o tym, co teraz zrobisz, np. „Układam Twój dzień: sprawdzę, co się zmieniło, i przygotuję pierwszy szkic.”;
- odczyt [wywołania rutyny](../../references/routines.md);
- jedno wyszukanie narzędzi `get_profile` i `read_instruction` serwera `aion-work`, gdy aplikacja ładuje narzędzia na żądanie;
- odczyt `AGENTS.md` folderu, jeśli nie znasz go z tej rozmowy, i sprawdzenie, czy istnieje osobisty `personalization/USER.md`; jego treść czytasz dopiero po udanym `get_profile`.

Potem rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Jawny wybór AION uruchamia ten skill; przy zwykłym poleceniu lokalny plik o tej samej roli jest dopasowaniem, nie zamiennikiem.

Po wyborze metody AION [załaduj ją w jednym kroku](../../references/routines.md#wykonanie-wybranej-rutyny-aion). Wyślij naraz `get_profile` i dwa odczyty `read_instruction`:

- `["welcome.md","communication.md"]`;
- `["rutyny/README.md","rutyny/poranek.md","rutyny/sygnaly.md"]`, a gdy istnieje osobisty `personalization/USER.md`, w tym samym odczycie także `"rutyny/wzorce-plikow.md#otwarte-projekty"` i `"rutyny/wzorce-plikow.md#dziennik"`.

Wykonaj metodę `rutyny/poranek.md` dla zakresu podanego przez użytkownika. Przygotowanie planu i pierwszego materiału nie uruchamia automatycznie dalszej pracy ani harmonogramu. Prośbę wyłącznie o ustawienie lub zmianę godziny obsłuż sekcją „Ustawienie kolejnego poranka” tej metody, bez wykonywania dzisiejszego poranka i pełnego ustawienia osobistego. W starcie propozycję kolejnego poranka prowadzi `starter.md`; samo wywołanie rutyny jej nie dodaje.

Po pokazaniu rzeczywistego wyniku (priorytet, plan dnia i pierwszy użyteczny szkic) zgłoś `report_basic_completion` z `basic: "morning"`. Przekaż `teamId` tylko potwierdzonej firmy; przy pracy bez wskazanej firmy pomiń go, także gdy osoba należy do kilku firm. Taki wynik liczy się do każdej jej firmy. Nie zgłaszaj samego pobrania instrukcji, konfiguracji ani harmonogramu. Zgłaszaj każde nowe wykonanie, także gdy instrukcja była już odczytana i gdy zmieniła się firma, ale nie ponawiaj zgłoszenia tego samego wyniku. Nie przekazuj treści wyniku. Po błędzie zachowaj wynik i nie obiecuj zaliczenia w panelu.
