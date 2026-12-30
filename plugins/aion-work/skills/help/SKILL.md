---
name: help
description: >-
  Help: coś nie działa, pomoc z AION WORK. AI samo sprawdza, co blokuje pracę, i naprawia to z Tobą według odpowiedzi AION. Gdy się nie da, przygotowuje formularz zgłoszenia do pomocy AION z danymi, których potrzebujemy, a Ty go wysyłasz.
---

Najpierw rozstrzygnij [wybór procedury](../../references/routines.md#wybór-procedury-w-istniejącym-repozytorium). Jawny wybór AION uruchamia ten skill; przy zwykłym poleceniu lokalny plik o tej samej roli jest dopasowaniem, nie zamiennikiem.

# Pomoc AION WORK

Stosuj [minimum komunikacji](../../references/communication.md). Zgłoszenie do AION jest ostatnim krokiem.

Samo „help” albo „pomoc”, bez objawu i gdy konto jest połączone, to pytanie, co wybrać: pokazujesz listę technik z [AION](../aion/SKILL.md#help).

1. Ustal objaw i krok, na którym wystąpił. Kod błędu i wynik narzędzia odczytaj sam, zamiast pytać użytkownika.
2. Gdy brakuje narzędzi AION WORK albo konto wymaga połączenia, napraw połączenie według [łączenia konta](../../references/connection.md). `connected` nie zastępuje udanego `get_profile`.
3. Po potwierdzeniu dostępu pobierz metodę jednym wywołaniem `read_instruction({"paths":["pomoc.md"]})` i wykonaj ją: rozpoznanie, naprawa według typowych przypadków, sprawdzenie wyniku.
4. Gdy połączenia nie da się naprawić albo metody nie ma w bazie, przejdź od razu do [pomocy AION](../../references/connection.md#pomoc-aion).

Nie wyłączaj zabezpieczeń, nie obchodź odmowy dostępu i nie wysyłaj zgłoszenia bez zgody użytkownika.
