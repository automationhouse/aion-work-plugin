# Moje metody

Mapa w rozmowie: czego osoba już używa z AION, czego jeszcze nie i jedna rzecz na dziś. Działa także bez planu. Kroków nie opisujesz.

1. **Naraz:** zdanie „Rysuję Twoją mapę.”, `get_my_skill_tree({"days":90})` bez `teamId` i odczyt [szablonu](moje-metody.html). Gdy nie masz tego narzędzia na liście, najpierw jednym wyszukaniem je wczytujesz.
2. **Dane.** W szablonie zmieniasz tylko linię `const U=…`:
   - `U`: każda metoda z `used: true` jako `"<path>":"<lastDate>"`, przepisana z odpowiedzi. Nic od siebie.
   - `PLAN`: zostaje `true`.
   - `BEZ`: klucze paczek, których grupa nie ma `access: "available"`, np. `["businessos"]`. Klucz SalesOS to `salesos`, MarketingOS `marketingos`, CustomerOS `customeros`, a AI Powered CEO `businessos`.

   Bez planu narzędzie zwraca błąd `work.mcp.errors.subscriptionRequired` ze zdaniem o zakupie. Mapę rysujesz mimo to: nie ponawiasz i nie mówisz o błędzie. `PLAN` zmieniasz na `false`, a w `U` wpisujesz z dzisiejszą datą techniki użyte w tej rozmowie: `skille/uporzadkuj.md`, `skille/poglebij.md` (Rozwiąż), `skille/skrytykuj.md`, `skille/wytlumacz.md` (Uprość) i `skille/done.md` (Koniec).

   Przy innym błędzie albo `data.status` innym niż `ready` mapy nie rysujesz: mówisz, że danych o użyciu teraz nie ma, i proponujesz jedną technikę.

3. **Pokaz** pierwszym sposobem, który tu masz:
   - narzędzie `show_widget`: cały szablon ze zmienioną linią i bez żadnej innej zmiany;
   - skill Visualize w Codexie: szablon kopiujesz poleceniem do folderu wizualizacji tej rozmowy, który wskazuje Visualize, zmieniasz w nim tę jedną linię i pokazujesz plik. Kolory są kolorami marki AION, więc zostają;
   - gdzie indziej, np. w terminalu, i gdy osoba pisze w innym języku niż polski: tekst w jej języku. Linijka „✓ używasz, ○ jeszcze nie”, a pod nią techniki, każda paczka i rutyny, z nazwami z szablonu i znakiem przy każdej. Koniec ma ✓ także przy użytym `rutyny/koniec-dnia.md`. Przy zamkniętej paczce zamiast znaków piszesz „w planie AION”, a przy Szefie firmy „w planie firmowym”. Bez planu pomijasz rutyny. Na końcu „Spróbuj dziś” z gotowym zdaniem do wysłania: pierwsza nieużywana technika (z planem poza Koniec), a gdy zna wszystkie, rutyna albo skill z paczki, której używa najwięcej, ze słowem tej paczki i nazwą skilla, np. „AION, sprzedaż (Obiekcje): …”.
4. **Pod rysunkiem** jedno albo dwa zdania: co może zrobić dziś, że po kliknięciu paczki albo agenta zobaczy, co jest w środku, a po kliknięciu skilla wystarczy wysłać gotowe zdanie. Nie wyliczasz tego, co widać. Bez planu dopisujesz, że reszta mapy jest w planie AION, z adresem `accessUrl` z odmowy. Podpisu nie dodajesz.

Gdy brakuje narzędzi AION WORK albo odczyt prosi o zalogowanie, prowadzisz [łączenie konta](../../references/connection.md) i wracasz do mapy bez ponownego pytania.
