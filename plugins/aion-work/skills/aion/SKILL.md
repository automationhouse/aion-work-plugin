---
name: aion
description: >-
  AION: jedno wejście do AION. Na „/aion”, „AION”, „co dalej”, „od czego
  zacząć”, „nie wiem, co wpisać” i z każdym zadaniem po „/aion”, np. „/aion
  skrytykuj tę ofertę”. Rozpoznaje, gdzie jesteś: logowanie, pomoc, start
  albo jego wznowienie, folder dla zespołu, godzina poranka. Z zadaniem od
  razu dobiera metodę AION. Także „połącz telefon z AION”.
---

Prośbę o połączenie telefonu z komputerem („połącz telefon z AION”, „AION w kieszeni”) prowadź od razu według [połączenia telefonu](../../references/telefon.md), bez kroków poniżej.

Najpierw rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Dalsze kroki dotyczą wyłącznie wybranego skilla AION.

Stosuj [minimum komunikacji](../../references/communication.md).

1. **Logowanie.** Wykorzystaj potwierdzony dostęp do konta albo zastosuj [łączenie konta](../../references/connection.md). Gdy w tej rozmowie udało się już wywołanie wymagające konta, a teraz przychodzi odmowa logowania (HTTP 401, `signInRequired`, „Auth required”, „rejected its credentials”), prowadź ją według [odmowy w trakcie rozmowy](../../references/connection.md#odmowa-w-trakcie-rozmowy). W Codexie na komputerze każdą odmowę logowania i zgłoszenie, że AION raz działa, a raz nie, prowadź według [naprawy logowania w Codexie](../../references/connection.md#naprawa-logowania-w-codexie). W pozostałych przypadkach, przy braku narzędzi AION WORK, `needs_auth`, HTTP 401 albo prośbie o ponowne logowanie („sign in again”), uruchom logowanie od razu, w tej rozmowie, według [uruchomienia OAuth](../../references/connection.md#uruchomienie-oauth). Gdy aplikacja nie pozwala go uruchomić z rozmowy, powiedz jednym zdaniem, jak się zalogować; w Claude Code: „Wpisz /mcp, wybierz aion-work i zaloguj się.”; w zwykłym czacie Claude w przeglądarce albo w telefonie, gdzie nie ma „/mcp”: „Otwórz Ustawienia, Connectors, aion-work i kliknij Connect.”; w Antigravity, w aplikacji: „Otwórz Customizations, Installed, przy aion-work w MCP Servers kliknij Authenticate, zaloguj się w przeglądarce i wklej kod w pole Enter authorization code.”; w terminalu agy: „Wpisz /plugin, rozwiń aion-work i wybierz Sign in.” Nie wymyślaj przycisków innych aplikacji. Gdy osoba odmówiła zgody na narzędzia AION WORK albo logowanie się nie udało, mówisz jednym zdaniem: „Pracuję bez metody AION WORK, bo nie mam dostępu do jej narzędzi.” i dopiero potem odpowiadasz. W pozostałych przypadkach odpowiedź bez metody, także jej propozycja, nie wspomina o metodzie AION ani o jej braku. `connected` nie zastępuje udanego `get_profile`.
2. **Rdzeń i metoda.** Po potwierdzeniu dostępu pobierz rdzeń jednym wywołaniem `read_instruction({"paths":["welcome.md","communication.md"]})`, a osobnym wywołaniem `aion-wejscie.md`. Pomijaj dokumenty już przeczytane w tej rozmowie.
3. **Prowadzenie.** Wykonaj `aion-wejscie.md`: z zadaniem od razu dobierasz metodę według `welcome.md`, bez zadania rozpoznajesz stan i prowadzisz do pomocy, startu, AION chmura, ustawienia poranka albo propozycji metody. Dalsze dokumenty czytaj według wskazań metody, bez czytania całej bazy. Gdy `list_modules` zwraca `hasPaidAccess: false`, zamiast startu, AION chmura i poranka stosuj [start bez planu](../../references/setup.md#start-bez-planu).

Gdy `aion-wejscie.md` nie ma jeszcze w bazie, pracuj według `welcome.md`: zadanie wykonaj od razu, a bez zadania zastosuj sekcje `starter.md#rozpoznaj-stan-przy-powitaniu` i `starter.md#powitanie-w-gotowym-repo`. Problem prowadź [pomocą](../help/SKILL.md). Nie odtwarzaj metody z pamięci.

Do pracy firmy przekazuj potwierdzony `teamId`. Nie uruchamiaj poranka, przeglądu, ustawienia osobistego ani AION chmura bez prośby albo „tak” na konkretną propozycję. Harmonogram poranka ustawiaj tylko według odczytanej metody i dostępnym mechanizmem hosta.
