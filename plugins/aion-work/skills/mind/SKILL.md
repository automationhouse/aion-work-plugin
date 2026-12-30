---
name: mind
description: >-
  Prywatne · AION MIND w tej aplikacji AI: co AION MIND o Tobie wie, którzy przewodnicy są dostępni i jak z nimi rozmawiać. „today” pokazuje Dziś: Cele na dziś, Priorytety i Kamień milowy.
argument-hint: "[today]"
disable-model-invocation: true
---

Tekst po komendzie mówi, czego osoba chce:

- **Bez tekstu:** osoba pyta, jak korzystać tutaj z AION MIND. Wywołaj `list_mind_guides` serwera `aion-work` i poprowadź wprowadzenie według jego pola `intro`.
- **`today`:** osoba chce zobaczyć swoje Dziś. Wywołaj naraz `list_mind_daily_goals`, `list_mind_priorities` z `weeks: 2` i `list_mind_milestones` z `limit: 2`, pokaż Cele na dziś, Priorytety tego tygodnia (`weekKey` to jego poniedziałek) i Kamień milowy tego miesiąca (`monthKey`), i na tym skończ, bez wprowadzenia. Bieżący tydzień i miesiąc licz od `date` z `list_mind_daily_goals`, bo to dzień w strefie czasowej tej osoby. Wpisu z innego tygodnia albo miesiąca nie pokazuj; gdy bieżącego nie ma, powiedz to jednym zdaniem.
- **Inne pytanie o MIND:** odpowiedz na nie zamiast wprowadzenia.

Gdy aplikacja ładuje narzędzia na żądanie, najpierw wyszukaj te, których potrzebujesz.

Gdy narzędzie zwraca błąd z polem `message`, powiedz to zdanie w języku osoby, z całym linkiem, i na tym skończ. Bez tego pola powiedz jednym zdaniem, że AION MIND teraz nie odpowiada i można spróbować za chwilę; powodu nie zgaduj.

Gdy serwer `aion-work` działa, a nie ma narzędzia, którego potrzebujesz, powiedz jednym zdaniem, że tej części AION MIND nie ma jeszcze na tym koncie: przy `list_mind_guides` chodzi o rozmowy z przewodnikami, przy `list_mind_daily_goals` o Dziś.
