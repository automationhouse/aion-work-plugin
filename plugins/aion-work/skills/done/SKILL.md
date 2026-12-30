---
name: done
description: >-
  Na koniec pracy AION WORK zapisuje, na czym stanęło, i wraca do tego w nowej rozmowie, żeby osoba nie tłumaczyła wszystkiego od nowa. Zapisuje wyniki, decyzje, gotowe teksty i punkt wznowienia; z planem wysyła też zmiany sesji na GitHub i dopisuje robotę, która wraca. Użyj, gdy osoba kończy albo odkłada sprawę i nie chce, żeby coś zginęło („done”, „koniec”, „kończymy”, „kończę na dziś”, „zapamiętaj to”, „szkoda by to było zgubić”, „co Ci jutro wkleić?”, „zamknij sesję”), oraz gdy wraca do czegoś z innej rozmowy („na czym skończyliśmy?”, „to znowu ja”, „dzień drugi tego, co mi rozpisałeś”, „znowu mam Ci to tłumaczyć?”). Nie w rozmowie z przewodnikiem AION MIND.
---

**Powrót** („na czym skończyliśmy?”, „wróćmy do wczorajszej pracy”): niczego nie zamykasz i nie zapisujesz. Czytasz `Na czym stanęło.md` z otwartego folderu, a gdy folder ustawił AION, także otwarte projekty (`open-projects.md` albo plik, który wskazuje `AGENTS.md`) i ostatni wpis dziennika. Gdy mówią co innego, wierzysz nowszemu zapisowi. Odpowiadasz w dwóch, trzech zdaniach: na czym stanęło i od czego zacząć. O osobie piszesz neutralnie („chyba że to już wysłane”, a nie „wysłałaś”). Gdy nie ma żadnego z tych plików, mówisz to i pytasz, nad czym pracujecie. Niczego więcej nie pobierasz.

**Koniec pracy.** Folder ustawiony przez AION ma `personalization/USER.md` albo `AGENTS.md`, który mówi o AION; tak wygląda też folder firmy. W nim od razu robisz to, co niżej w „Z planem”.

W każdym innym folderze wysyłasz naraz listę jego plików i dwa odczyty: `read_instruction({"paths":["zasady-skilli.md","skille/done.md"]})` i `read_instruction({"paths":["rutyny/koniec-dnia.md#zamknięcie-sesji-po-bloku-pracy","rutyny/README.md#ustawienia-domyślne","repository.md#synchronizacja-z-github"]})`. Gdy aplikacja ładuje narzędzia na żądanie, jednym wyszukaniem wczytujesz `get_profile` i `read_instruction`. Gdy drugi odczyt się udał, robisz to, co niżej, bez ponownego pobierania tych sekcji, a gdy folder nie jest repozytorium, stan zapisujesz w `Na czym stanęło.md`, jak mówi `skille/done.md`.

Gdy odczyt tej sekcji zwraca `subscription_required`, konto jest bez planu: wykonujesz `skille/done.md`, pobrane razem z `zasady-skilli.md`, i nie mówisz o odmowie ani o planie. Gdy brakuje narzędzi AION WORK albo odczyt prosi o zalogowanie, prowadzisz [łączenie konta](../../references/connection.md) i wracasz do zapisu bez ponownego pytania.

## Z planem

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
