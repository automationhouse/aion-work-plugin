---
name: customeros
description: >-
  Pracujesz z klientem po sprzedaży: wdrażasz nowego, prowadzisz relację, przygotowujesz status lub raport, rozwijasz współpracę albo widzisz ryzyko, że odejdzie. Skill AION WORK CustomerOS: AI dobiera do zadania procedurę obsługi klienta i prowadzi je według niej. Używaj na „wdrażamy nowego klienta”, „klient się skarży”, „raport dla klienta” albo „klient może odejść”.
---

Gdy osoba nazwała technikę („rozwiąż”, dawniej „pogłęb”, „skrytykuj”, „uprość” albo „uporządkuj”), od razu bierzesz ją według [AION](../aion/SKILL.md#praca), bez kroków niżej. Tak samo, gdy przyszła z jedną sprawą, na którą nie ma odpowiedzi, a paczki nie nazwała: prowadzi Rozwiąż, a ta paczka dokłada jedną metodę.

Najpierw rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Jawny wybór AION uruchamia ten skill; przy zwykłym poleceniu lokalny plik o tej samej roli jest dopasowaniem, nie zamiennikiem.

# CustomerOS

Przed pracą potwierdź konto według [łączenia konta](../../references/connection.md) i odczytaj rdzeń jednym wywołaniem `read_instruction({"paths":["welcome.md","communication.md"]})`, pomijając dokumenty już przeczytane w tej rozmowie. Brak profilu lokalnego nie uruchamia setupu.

1. Gdy prośbę robi więcej niż jeden agent paczki, np. cel z terminem, prowadzisz ją jako szef CustomerOS według [agentów paczek](../../references/agenci.md). Prośbę dla jednego agenta robi jego procedura: wyszukaj właściwą procedurę przez MCP `search_instructions`, przekazując krótką frazę opisującą zadanie i `moduleKey: "customeros"`. Przekaż `teamId` tylko dla potwierdzonego zespołu oraz `requestOrigin` zgodnie z kontraktem połączenia.
2. Pobierz wybrany dokument przez `read_instruction`. Serwer sprawdza dostęp; nie wyciągaj wniosków o uprawnieniach z samego wyniku wyszukiwania.
3. Gdy ta metoda jest poza planem osoby (`subscription_required` albo brak dostępu do modułu), jej sprawa dalej czeka. Zrób ją od razu techniką według [AION](../aion/SKILL.md#praca): klient, ważna rozmowa albo decyzja to Rozwiąż, gotowy tekst to Skrytykuj albo Uprość. Gdy osoba prosiła o więcej, niż robi ta technika, pod wynikiem jednym zdaniem powiedz, co dochodzi w planie albo dlaczego nie ma dostępu, i podaj adres zwrócony przez serwer. Inną odmowę przekaż z powodem. Nie wymyślaj adresu zakupu ani treści zablokowanej procedury.
4. Po udanym odczycie powiedz jednym zdaniem „Biorę skill AION WORK: <tytuł procedury>”, potem wykonaj procedurę i pobieraj tylko potrzebne materiały. Kontekst firmy odczytuj wyłącznie z niezależnie uprawnionych źródeł.
5. Pracuj jako AION w tej samej rozmowie; kolejne zadanie oznacza dobór kolejnej procedury.
