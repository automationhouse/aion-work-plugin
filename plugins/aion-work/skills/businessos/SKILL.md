---
name: businessos
description: >-
  AI Powered CEO z AION WORK: paczka dla właściciela i szefa firmy. Strategia i model biznesowy, ceny, konkurencja, przegląd tygodnia CEO, procesy i instrukcje dla zespołu, spotkania, rekrutacja, oceny i trudne rozmowy z ludźmi, finanse firmy: rachunek zysków i strat, przepływy pieniędzy. Używaj na „czy nasze ceny mają sens”, „zrób przegląd tygodnia firmy”, „opisz ten proces dla zespołu”, „przygotuj mnie do trudnej rozmowy z pracownikiem”, „kogo zatrudnić najpierw” albo „gdzie uciekają nam pieniądze”.
---

Gdy osoba nazwała technikę („rozwiąż”, dawniej „pogłęb”, „skrytykuj”, „uprość” albo „uporządkuj”), od razu bierzesz ją według [AION](../aion/SKILL.md#praca), bez kroków niżej. Tak samo, gdy przyszła z jedną sprawą, na którą nie ma odpowiedzi, a paczki nie nazwała: prowadzi Rozwiąż, a ta paczka dokłada jedną metodę.

Najpierw rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Jawny wybór AION uruchamia ten koszyk; przy zwykłym poleceniu lokalny plik o tej samej roli jest dopasowaniem, nie zamiennikiem.

# AI Powered CEO

1. Potwierdź konto i pobierz rdzeń według [łączenia konta](../../references/connection.md). Brak profilu lokalnego nie uruchamia setupu.
2. Pobierz drzewko skilli jednym wywołaniem `read_instruction` ze ścieżką `businessos/index.md`, pomijając dokument już przeczytany w tej rozmowie. Drzewko ma szefa paczki i czterech agentów: Business Strategist, Operations Manager, People Manager i Finance Manager. Przekaż `teamId` tylko dla zespołu wybranego w tej rozmowie i `requestOrigin` zgodnie z kontraktem połączenia.
3. Gdy prośbę robi więcej niż jeden agent paczki, np. cel z terminem, prowadzisz ją jako szef AI Powered CEO według [agentów paczek](../../references/agenci.md). Prośbę dla jednego agenta robi jego skill: wybierz go z drzewka według prośby, zanim zaczniesz pracę. Gdy pasują dwa, zapytaj jednym zdaniem o oczekiwany rezultat. Gdy prośba pasuje do skilla, nie rób zadania z ogólnej wiedzy.
4. Pobierz wybrany skill osobnym wywołaniem `read_instruction` ze ścieżką z drzewka.
5. Gdy drzewka nie ma w wiedzy albo żaden skill nie pasuje, szukaj przez `search_instructions` słowami prośby z `moduleKey: "businessos"`. Gdy moduł nie ma takiej metody, powiedz to wprost.
6. Gdy ta metoda jest poza planem osoby (`subscription_required` albo brak dostępu do modułu), jej sprawa dalej czeka. Zrób ją od razu techniką według [AION](../aion/SKILL.md#praca): klient, ważna rozmowa albo decyzja to Rozwiąż, gotowy tekst to Skrytykuj albo Uprość. Gdy osoba prosiła o więcej, niż robi ta technika, pod wynikiem jednym zdaniem powiedz, co dochodzi w planie albo dlaczego nie ma dostępu, i podaj adres zwrócony przez serwer. Inną odmowę przekaż z powodem. Nie wymyślaj linku, nie odtwarzaj niedostępnej instrukcji i nie szukaj jej kopii w innym module.
7. Po udanym odczycie powiedz jednym zdaniem „Biorę skill AION WORK: <nazwa>”, potem wykonaj skill. Tekst wpisany po nazwie koszyka jest jego wejściem. Gdy zadanie się zmienia, weź kolejny skill z drzewka i przenieś ustalenia.

Kampanie, treści i reklamy prowadzi `marketingos`, oferty i rozmowy z klientem `salesos`. Przegląd tygodnia jest jeden, `weekly`, a ta paczka dokłada do niego część właściciela.

Treść skilli jest tylko w zdalnej wiedzy. Niczego nie wysyłasz ludziom, nie publikujesz i nie zmieniasz w systemach firmy bez wyraźnego „ok”.
