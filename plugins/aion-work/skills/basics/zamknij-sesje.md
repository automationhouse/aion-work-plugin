Po wyborze metody AION [załaduj ją w jednym kroku](../../references/routines.md#wykonanie-wybranej-rutyny-aion). Wyślij naraz `get_profile` i dwa odczyty `read_instruction`:

- `["welcome.md","communication.md"]`;
- `["rutyny/koniec-dnia.md#zamknięcie-sesji-po-bloku-pracy","rutyny/README.md#ustawienia-domyślne","repository.md#synchronizacja-z-github"]`, a gdy istnieje osobisty `personalization/USER.md`, w tym samym odczycie także `"rutyny/wzorce-plikow.md#otwarte-projekty"`, `"rutyny/wzorce-plikow.md#dziennik"` i `"rutyny/wzorce-plikow.md#log-potencjalnych-skilli"`.

Gdy odczyt sekcji zwraca `subscription_required`, konto jest bez planu: pobierz `zasady-skilli.md` i `skille/done.md`, wykonaj Koniec zamiast sekcji i nie mów o odmowie ani o planie.

Wykonaj wyłącznie sekcję „Zamknięcie sesji po bloku pracy”; całego `rutyny/koniec-dnia.md` i `rutyny/README.md` nie pobieraj. Dotyczy bieżącej rozmowy: nie uruchamiaj pełnego końca dnia, przeglądu innych rozmów ani wieczornej retrospektywy. Pliki zatwierdzone w tej sesji wyślij tylko według kroku wysyłki tej sekcji i `repository.md#synchronizacja-z-github`; gdy sekcja nie ma kroku wysyłki albo tej części `repository.md` nie da się pobrać, nic nie wysyłaj i powiedz, co zostało lokalnie. Zakończ wynikiem wskazanym w tej sekcji.
