# GryNaKibelek 2.0 — stabilność i wydajność

## Zmiany w tym etapie

- Karty gra2–gra5 i ich cele dnia opisują właściwe gry. Identyfikatory plików zostały zachowane, aby nie zerwać linków ani zapisów.
- Usunięte ogrodzenia Markdown w gra4, gra5 i gra18.
- PWA: 18 gier w pamięci, ścieżki względne do zakresu instalacji, osobna odpowiedź offline dla brakujących zasobów, bez usuwania innych cache. Zewnętrzne skrypty Three.js/Tailwind są zapamiętywane po udanym pobraniu; pierwsze uruchomienie 3D nadal może wymagać internetu. Aktualizacja workera następuje po zamknięciu starych kart.
- Automatyczne wyzwania: Kosmiczny Patrol, Żabka na Pasach, Nocna Strzelnica, Skoki Narciarskie, Balloon Shooter, Shark Evolution i Toilet Apocalypse. Pozostałe pozostają uczciwie oznaczone jako ręczne. Wyzwanie wiąże wynik z grą, konkretnym celem i datą Europe/Warsaw. Punkty są lokalne i nie stanowią dowodu do gry rywalizacyjnej.
- Naprawiono mieszanie dat w wyborze wyzwania (32-bitowe mnożenie Math.imul). W dniu wdrożenia niezakończone wyzwanie może zmienić temat; wcześniej zdobyte XP pozostają.
- Ocena potwierdzana po zapisie, zabezpieczenie przed wielokrotnym klikaniem podczas zapisu i walidacja wejścia. To jest utwardzenie klienta, a nie zabezpieczenie serwera.
- Śnieg nie rysuje w tle; usuwany jest listener zmiany rozmiaru. Limit renderowania 1,5x DPR w trzech grach 3D na ekranach wysokiej rozdzielczości. Nie jest to pomiar FPS.

## Testy

Uruchom:
```sh
node tests/smoke.cjs
```

Składnia wszystkich lokalnych skryptów, katalog, ścieżki, symulowane zachowanie wyzwania/XP, wynik głosowania i service worker. Przed scaleniem wykonać testy przeglądarkowe (iPad Safari, Android Chrome, desktop), każdej z siedmiu integracji i rzeczywistego trybu offline. Nie testować zapisów na żywej produkcji przypadkowymi danymi.

## Następny etap: bezpieczeństwo i globalny ranking graczy

Zakres wymaga dostępu do konsoli Firebase i autoryzacji właściciela. W repozytorium nie ma aktualnych reguł wdrożonej RTDB. Nie przełączać produkcji na nowe reguły bez migracji i testów emulatora.

1. Wyeksportować i sprawdzić aktualne Security Rules. Zweryfikować kopię zapasową danych i limity projektu.
2. Włączyć Anonymous Authentication i skonfigurować App Check dla domeny. Początkowo monitorować ruch, a enforcement włączyć dopiero po weryfikacji prawidłowych klientów.
3. Dodać równoległą przestrzeń `v2`. Głos 1–5 zapisywać jako jeden rekord na UID per gra; Cloud Function liczy publiczne agregaty. Wartości historyczne nie pozwalają odtworzyć pojedynczych głosów, więc wymagają decyzji migracyjnej.
4. Komentarze i zliczanie uczestnictwa obsługiwać przez kontrolowany endpoint z walidacją długości, typów i limitu żądań. Moderacja przez administratora. Nie pobierać całej kolekcji komentarzy na stronę główną; użyć osobnych liczników i limitowanych zapytań.
5. Osobny publiczny ranking tygodniowy graczy, bez e-maili i danych prywatnych. Pseudonim i pozycja, opcjonalny udział. Wyniki publikowane tylko przez backend.
6. XP pozostaje lokalne dopóki brak wiarygodnego sposobu oceny wyników. Proste gry uruchamiane po stronie klienta nie zapewniają niezawodnego anti-cheat; ewentualny ranking niesprawdzonych wyników musi tak je oznaczać. Nie importować starego localStorage do zaufanego globalnego rankingu.
7. Dopiero po testach migracji ograniczyć zapisy do starych ścieżek i przełączyć klienta na nowe API.

Przykładowy fragment zasad `firebase-v2-rules.example.json` opisuje izolowany model docelowy. NIE jest kompletną konfiguracją i NIE należy go wdrażać samodzielnie. Nadrzędne reguły zezwalające na zapis mogłyby obejść ograniczenia potomne.

## Dalsza optymalizacja

Po testach rzeczywistych urządzeń: profilowanie czasu do pierwszej rozgrywki, pamięci i liczby FPS; wspólny moduł pauzy podczas ukrycia strony i ustawienia jakości grafiki. Dokończenie integracji pozostałych 11 gier oraz wspólnych osiągnięć. Gry rysunkowe pozostają pomysłem na osobny eksperyment.
