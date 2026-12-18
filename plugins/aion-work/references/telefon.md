# AION w kieszeni: połączenie telefonu z komputerem (beta)

Osoba pisze w aplikacji AION na telefonie, a zadanie wykonuje ten komputer: Claude Code albo Codex z wtyczką AION WORK, na planie tej osoby, w tym folderze. Telefon i komputer łączą się przez szyfrowany kanał; przekaźnik nie widzi treści. Działa, tylko gdy komputer jest włączony i nie śpi. Na razie tylko na macOS i Linuksie: na Windows powiedz to jednym zdaniem i nie uruchamiaj skryptu.

Najpierw sprawdź get_profile. Bez `phone: true` nie uruchamiaj `pair` ani `start` i powiedz jednym zdaniem, że AION w kieszeni jest na razie w zamkniętej becie i nie jest dostępny na tym koncie. `status`, `stop` i `unpair` działają bez tej flagi, żeby dało się odłączyć telefon.

Skrypt: `../scripts/telefon/aion-telefon.mjs` względem tego pliku. Ustal jego pełną ścieżkę z położenia tego pliku. Wymaga Node 22 lub nowszego: sprawdź `node --version`; gdy go brak albo jest starszy, powiedz jednym zdaniem, że trzeba zainstalować Node ze strony nodejs.org (wersja LTS), i zaczekaj.

## Połączenie

1. Na Macu zapytaj raz: „Czy komputer ma nie zasypiać, gdy usługa działa? Wtedy telefon zastanie go włączonego.” Na Linuksie powiedz jednym zdaniem, że skrypt nie blokuje usypiania i trzeba je wyłączyć w ustawieniach systemu, żeby telefon zastawał komputer włączony.
2. Uruchom skrypt w folderze AION, w którym osoba pracuje z AION (nie w podfolderze firmy ani w folderze systemowym): `node "<skrypt>" pair`. Na „tak” na Macu dodaj `--keep-awake`, także później przy `start`. Dodaj `--agent codex`, gdy rozmowa toczy się w Codexie; w Claude Code zostaw domyślne. Środowisko testowe AION dostaje `--env dev`, tylko gdy osoba o to prosi.
3. Skrypt otwiera w przeglądarce kod QR. Powiedz: „Zeskanuj kod aparatem telefonu i potwierdź w aplikacji AION. Kod działa 10 minut i tylko raz.” Gdy aparat nie otwiera aplikacji, osoba może skopiować link spod kodu na tej stronie, przesłać go sobie na telefon i otworzyć. Sam tej strony nie czytaj: link zawiera jednorazowy kod.
4. Po potwierdzeniu przez osobę sprawdź `node "<skrypt>" status`. „Telefon: połączony” kończy połączenie: powiedz, że może pisać w aplikacji w trybie AION Work, a komputer musi być włączony.

Kodu QR, linku ani pliku `~/.aion/telefon/state.json` nie wklejaj do repozytorium ani do wiadomości innym osobom: kto zeskanuje kod pierwszy, ten łączy telefon.

## Później

- `status`: czy usługa działa i czy telefon jest połączony.
- `start`: uruchamia usługę po restarcie komputera, bez nowego parowania.
- `stop`: zatrzymuje usługę; telefon zostaje sparowany.
- `unpair`: odłącza telefon od tego komputera. Nowy telefon albo zgubiony telefon: `pair` od nowa, poprzedni przestaje działać.

## Co robi komputer z wiadomością z telefonu

Usługa uruchamia `claude -p` albo `codex exec` w folderze z parowania, z ustawieniami tej osoby. Claude Code może edytować pliki w tym folderze i używać narzędzi AION WORK; polecenia w terminalu tylko wtedy, gdy pozwalają na nie ustawienia osoby. Codex działa w piaskownicy `workspace-write`.
