# Kontrola repo

Kontrola repo pilnuje, żeby AI znajdowało w folderze firmy właściwe pliki i nie zapychało kontekstu. Skrypt `scripts/kontrola/work_kontrola.py` niczego nie zmienia i działa w każdym repozytorium Git. W repo na GitHubie uruchamia go przy każdym pushu i PR workflow z akcją wtyczki. Kiedy kontrolę instalujesz, mówi zdalny `working-folder.md` (standard repo) i higiena repo; tu jest sposób.

## Co sprawdza

- **Długość plików dla AI** (`budget`): przybliżone tokeny pliku `.md` (znaki / 3) wobec budżetu: `AGENTS.md` 4000, `SKILL.md` 6000, pozostałe 12000. Pomija foldery `raw/`; foldery `archiwum/` i `archive/` są zwolnione z budżetu.
- **Opis Scope** (`budget`): nowy plik `.md` ma pod tytułem `> **Scope:** jedno zdanie, co jest w pliku i dla kogo` albo pole `description:` w nagłówku YAML. Z opisów powstaje spis.
- **Martwe pliki** (`unreachable`): plik `.md`, do którego nie prowadzi żadna wzmianka od plików startowych. Pliki startowe: `AGENTS.md`, `CLAUDE.md`, `README.md`, `AION_WZORCE.md`, `open-projects.md`, `DATA_SOURCES.md`, pliki bezpośrednio w `people/` i `AION_USERS/`, skille `.agents/skills/*/SKILL.md` i `.claude/skills/*/SKILL.md` oraz `.claude/commands/`. Wzmianka to link, ścieżka w backtickach albo ścieżka `.md` w tekście, liczona od głównego folderu i od folderu pliku. Wzmianka folderu wskazuje jego `README.md` (spis folderu), a folder bez README w całości. Wzorzec z miejscem do wpisania, np. `clients/<klient>/log.md`, wskazuje każdy pasujący plik. Wzmianki w `company/decisions.md` nie prowadzą, bo to historia.
- **Spis** (`index`): spis plików `.md` z opisów Scope i tokenów, na żądanie; nie jest plikiem w repo i nie wymaga utrzymania.

Na GitHubie kontrola jest zapadką: zgłasza tylko to, co pogorszył push albo PR (nowy plik ponad budżet, plik ponad budżet, który urósł, nowy plik bez Scope, plik, który stracił ostatnią wzmiankę). Stare problemy nie dają błędu, dopóki nie rosną. Niczego nie blokuje: daje czerwony krzyżyk i mail autorowi zmiany.

## Wywołanie lokalne

Użyj wykrytego interpretera Pythona 3.10+ i rzeczywistej ścieżki wtyczki; na Windows `py`.

```sh
python3 "<plugin>/scripts/kontrola/work_kontrola.py" --repo "<folder>" budget
python3 "<plugin>/scripts/kontrola/work_kontrola.py" --repo "<folder>" unreachable --base origin/main
python3 "<plugin>/scripts/kontrola/work_kontrola.py" --repo "<folder>" index <podfolder> [-r] [--search "<hasło>"]
```

Kod 0: czysto, 1: znalezione problemy, 2: kontrola nie zadziałała (brak Gita, zły `AION_KONTROLA.json`). Spisu używasz przed czytaniem dużego folderu: najpierw spis, potem tylko potrzebny plik.

## Instalacja w repo na GitHubie

Instalujesz w zleconym zakresie, w repo firmy albo sejfu na GitHubie. Folder bez GitHuba korzysta tylko z wywołania lokalnego.

1. Sprawdź, czy repo ma już `.github/workflows/aion-kontrola.yml` albo własną kontrolę o tym zakresie. Własnej kontroli firmy nie zastępujesz; zaproponuj przejście na akcję wtyczki tylko na prośbę.
2. Zapisz plik według wzorca niżej, bez zmian, i dopisz go do `AION_WZORCE.md` według zdalnego `working-folder.md`.
3. Przed wysyłką uruchom lokalnie `budget` i `unreachable` bez `--base`. Wynik pokaż krótko jako stan wyjściowy: zapadka go nie zgłasza, dopóki nie rośnie.
4. Wyślij według zasad repo i [bezpiecznika](guard.md). Wysyłka pliku workflow wymaga prawa `workflow` w logowaniu GitHub. Przy odmowie typu „refusing to allow … to create or update workflow … without `workflow` scope” poprowadź użytkownika przez ponowne logowanie z tym prawem w narzędziu, którego używa (np. `gh auth refresh -s workflow`); nie omijaj odmowy innym kanałem.
5. Po wysyłce sprawdź pierwszy przebieg „AION kontrola repo” w zakładce Actions, gdy masz do niej dostęp. Prywatne repo na darmowym planie GitHuba ma limit minut Actions; kontrola trwa kilkanaście sekund.

```yaml
# AION WORK: kontrola repo. Niczego nie blokuje: czerwony krzyżyk i mail znaczą
# „w plikach, które właśnie wysłałeś, jest coś do poprawki”. Opis: AION WORK, references/kontrola.md.
name: AION kontrola repo

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  kontrola:
    name: Sprawdzenie Twoich zmian (nic nie blokuje)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: automationhouse/aion-work-plugin/plugins/aion-work/kontrola@main
```

Gdy domyślna gałąź repo nie nazywa się `main`, wpisz jej nazwę w `branches`. Akcja pochodzi z publicznej dystrybucji wtyczki i aktualizuje się razem z nią.

## Ustawienia repo

Domyślne wartości pasują do [standardu repo](#co-sprawdza). Różnice repo zapisujesz w `AION_KONTROLA.json` w głównym folderze, tylko gdy są potrzebne:

```json
{
  "historyFiles": ["company/decisions.md", "operations/dziennik.md"],
  "mentionBases": ["marketing/*"]
}
```

| Pole | Domyślnie | Znaczenie |
|---|---|---|
| `budgets` | `{"AGENTS.md": 4000, "SKILL.md": 6000}` | budżet tokenów według nazwy pliku; dopisane nazwy uzupełniają domyślne |
| `defaultBudget` | `12000` | budżet pozostałych plików `.md` |
| `requireScope` | `true` | czy nowy plik musi mieć opis Scope |
| `skipFolders` | `["raw"]` | nazwy folderów pomijanych w całości |
| `archiveFolders` | `["archiwum", "archive"]` | nazwy folderów zwolnionych z budżetu |
| `entryFiles` | lista z „Co sprawdza” | pliki, do których AI trafia bez wzmianki |
| `entryFolders` | `["people", "AION_USERS"]` | foldery, których pliki AI przegląda w całości |
| `historyFiles` | `["company/decisions.md"]` | pliki z historią: ich wzmianki nie prowadzą |
| `mentionBases` | `[]` | dodatkowe foldery, od których liczą się ścieżki, np. folder marki `marketing/*` |

Pole spoza tabeli albo zły typ kończy kontrolę kodem 2. `AION_KONTROLA.json` jest plikiem `AION_*`: zmieniasz go na prośbę firmy albo w ramach zleconej konfiguracji.

## Interpretacja

Nie skracasz, nie dzielisz i nie usuwasz plików bez polecenia. Za długi plik dzielisz według tematów i zostawiasz w nim spis z odsyłaczami; treść przenosisz dosłownie. Martwy plik podpinasz w dokumencie o tym temacie (np. `README.md` folderu) albo proponujesz usunięcie, gdy jest zbędny. Kontrola nie zastępuje [bezpiecznika](guard.md) ani [diagnostyki folderu](health.md).
