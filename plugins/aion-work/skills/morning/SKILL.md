---
name: morning
description: >-
  Poranek z AION WORK: ważne zmiany, priorytet dnia i pierwszy gotowy szkic. Używaj na „morning”, „poranek”, „zaplanuj mi dzień” albo „od czego dziś zacząć”.
---

Pierwsza odpowiedź w tej rutynie zawiera naraz:

- jedno krótkie zdanie do osoby, w jej języku, o tym, co teraz zrobisz, np. „Układam Twój dzień: sprawdzę, co się zmieniło, i przygotuję pierwszy szkic.”;
- odczyt [wywołania rutyny](../../references/routines.md);
- jedno wyszukanie narzędzi `get_profile`, `read_instruction` i `list_mind_daily_goals` serwera `aion-work`, gdy aplikacja ładuje narzędzia na żądanie;
- odczyt `AGENTS.md` folderu, jeśli nie znasz go z tej rozmowy, i sprawdzenie, czy istnieje osobisty `personalization/USER.md`; jego treść czytasz dopiero po udanym `get_profile`.

Potem rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Jawny wybór AION uruchamia ten skill; przy zwykłym poleceniu lokalny plik o tej samej roli jest dopasowaniem, nie zamiennikiem.

Po wyborze metody AION [załaduj ją w jednym kroku](../../references/routines.md#wykonanie-wybranej-rutyny-aion). Wyślij naraz `get_profile` i dwa odczyty `read_instruction`:

- `["welcome.md","communication.md"]`;
- `["rutyny/README.md","rutyny/poranek.md","rutyny/sygnaly.md"]`, a gdy istnieje osobisty `personalization/USER.md`, w tym samym odczycie także `"rutyny/wzorce-plikow.md#otwarte-projekty"` i `"rutyny/wzorce-plikow.md#dziennik"`.

Gdy masz narzędzie `list_mind_daily_goals` serwera `aion-work`, a osoba chce dzisiejszego poranka, a nie samej zmiany godziny, dołącz do tego kroku jego wywołanie bez daty. Wynik to karta Celów na dziś, którą osoba odhacza bez wychodzenia z rutyny; bez tego narzędzia poranek nie ma tego kroku i o nim nie wspominasz.

Wykonaj metodę `rutyny/poranek.md` dla zakresu podanego przez użytkownika. Przygotowanie planu i pierwszego materiału nie uruchamia automatycznie dalszej pracy ani harmonogramu. Prośbę wyłącznie o ustawienie lub zmianę godziny obsłuż sekcją „Ustawienie kolejnego poranka” tej metody, bez wykonywania dzisiejszego poranka i pełnego ustawienia osobistego. W starcie propozycję kolejnego poranka prowadzi `starter.md`; samo wywołanie rutyny jej nie dodaje.

Gdy odczyt MIND zwraca błąd, poranek idzie dalej bez MIND i bez propozycji celów. Na jego końcu, także gdy kończy się bez planu, dodajesz najwyżej jedno zdanie o wszystkich nieudanych odczytach MIND razem:

- `mindConsentRequired`: zdanie z pola `message`, w języku osoby, z całym linkiem;
- `mindAccessDisabled` i `subscriptionRequired`: nic, bo dostęp wyłączyła sama osoba albo nie ma go w planie;
- inny błąd: że danych z AION MIND nie udało się teraz odczytać, bez zgadywania powodu.

Priorytetów z tygodni, które już minęły, nie pokazujesz i o nich nie wspominasz, także gdy ten tydzień nie ma żadnych.

**Cele na dziś.** Ustawione cele bierzesz pod uwagę przy wyborze głównego rezultatu, jak Priorytety. Gdy odczyt się udał i na dziś nie ma celów, kończysz plan jednym zdaniem z propozycją konkretnej listy, np. „Ustawić jako Cele na dziś: ofertę dla Hurtowni Lipa, telefon do Marka i agendę piątkowego spotkania? Możesz podać własne.” Gdy na dziś nie ma celów, a metoda kończy poranek bez planu, bo nie ma materiału, kończysz go pytaniem o cele, np. „Jakie masz cele na dziś? Podaj do pięciu, a zapiszę je.” To pytanie nie jest dodatkowym pytaniem, które metoda wtedy pomija. Zapisujesz `set_mind_daily_goals` na dziś dopiero po odpowiedzi na tę propozycję: po „tak” tę listę, po własnej liście cele słowami osoby, najwyżej 5. Tuż przed zapisem odczytujesz dzień jeszcze raz: cele dodane w tym czasie w aplikacji zostają na początku listy. Wynik pokazuje kartę z celami do odhaczenia. Gdy poranek kończy się innym pytaniem albo propozycją, na którą osoba może odpowiedzieć „tak”, propozycja celów czeka na odpowiedź na nie. Zaplanowany poranek tylko pokazuje kartę i propozycję, bez zapisu.

Po pokazaniu rzeczywistego wyniku (priorytet, plan dnia i pierwszy użyteczny szkic) zgłoś `report_basic_completion` z `basic: "morning"`. Przekaż `teamId` tylko potwierdzonej firmy; przy pracy bez wskazanej firmy pomiń go, także gdy osoba należy do kilku firm. Taki wynik liczy się do każdej jej firmy. Nie zgłaszaj samego pobrania instrukcji, konfiguracji ani harmonogramu. Zgłaszaj każde nowe wykonanie, także gdy instrukcja była już odczytana i gdy zmieniła się firma, ale nie ponawiaj zgłoszenia tego samego wyniku. Nie przekazuj treści wyniku. Po błędzie zachowaj wynik i nie obiecuj zaliczenia w panelu.
