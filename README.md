# Pokój w dżungli

Animacja VR na gogle Quest (WebXR). Stoisz w swoim pokoju, a jego model leży dokładnie na prawdziwych ścianach.

| Czas | Co się dzieje |
|---|---|
| 0–5 s | nic |
| 5–13 s | zbliżające się kroki, drży lampa, na ścianie pojawiają się pęknięcia |
| 13 s | stopa diplodoka rozbija ścianę z telewizorem i kawałek sufitu, widać prehistoryczną dżunglę |
| 20–42 s | diplodok zagląda przez dziurę, ryczy i odchodzi |
| 42–62 s | z dżungli wychodzi tyranozaur, ryczy i wsadza łeb do pokoju |
| 62–113 s | po kolei niszczy pokój: ściana, sufit, choinka, okna, druga strona ściany |
| 113–140 s | ryk nad głową i odejście w dżunglę |

Czasy są przybliżone, bo aktorzy ustawiają się do miejsca, w którym stoisz.

## Uruchomienie

Gogle wymagają adresu `https`. Najprościej włączyć GitHub Pages: *Settings → Pages → Deploy from a branch*,
gałąź z tym kodem, folder `/ (root)`. Strona pojawi się pod `https://tevenenrk.github.io/Room-anim/`.

1. Na Quest zrób skan pokoju: *Ustawienia → Przestrzeń fizyczna*.
2. Otwórz stronę w przeglądarce Quest i wybierz **Twój pokój na skanie**. Zgódź się na dane przestrzeni.
3. Model jest półprzezroczysty, więc widać, czy pasuje. Celuj w panel i naciśnij **START**.

Na komputerze wystarczy dowolny serwer plików, np. `python3 -m http.server`, i przycisk **Podgląd na ekranie**.

### Gdy model nie pasuje

- **Obróć o 180°**: pokój jest prostokątem i bez drzwi czy okien w skanie da się go pomylić z odwróconym.
- **Dopasuj ręcznie**: prawa gałka przesuwa, lewa obraca. Poprawka zapisuje się w przeglądarce.
- **Usuń poprawkę** wraca do samego skanu, a **Zeskanuj pokój** uruchamia skanowanie w goglach.

### Sterowanie

- Gogle: spust wybiera, B lub Y przerywa.
- Komputer: mysz rozgląda, WASD to ruch, spacja startuje, Esc przerywa.
- `?t=60` w adresie zaczyna od 60. sekundy.

## Rakieta (szkielet)

`rakieta.html` to drugi tryb, na razie szkielet do oceny ujęć na ekranie: bez dźwięku i bez wejścia do gogli.
Odliczanie na telewizorze, rozpad pokoju, start z plaży w Kołobrzegu, lot na zachód, orbita, Księżyc i podróż po granicę
widzialnego Wszechświata. Pasek na dole przeskakuje między scenami, `?t=156` zaczyna od wybranej sekundy.

- `src/rakieta/lot.js`: tor lotu i czasy scen, tu zmienia się przebieg
- `src/rakieta/main.js`: rozpad pokoju, światło, składanie obrazu; `rakieta.js`: rakieta, wieża, dym; `kosmos.js`: od Księżyca po granicę Wszechświata
- `src/ziemia/`: Ziemia i okolice Kołobrzegu, `src/miasto/`: miasto

## Bezpieczeństwo

Model zasłania prawdziwy pokój. Meble i ściany **nadal stoją**, nawet gdy w goglach już ich nie ma.
Stój albo siedź i nie chodź podczas animacji. Gdy zbliżysz głowę lub rękę do prawdziwej ściany, po wybiciu dziury
pojawia się na niej siatka ostrzegawcza. Siatka pilnuje tylko ścian, nie mebli.

## Co jest gdzie

- `src/scenariusz.js`: przebieg animacji, tu zmienia się kolejność i czasy
- `src/dino.js`, `trex.js`, `diplodok.js`: chód, oddech, spojrzenia, ryk, gryzienie, ogon (liczone na żywo)
- `src/skora.js`: cieniowanie skóry, oczu i zębów (odbicia dżungli, światło otoczenia, prześwitywanie, tanie miękkie cienie)
- `src/pokoj.js`: podział pokoju na kawałki i fizyka rozpadu
- `src/skan.js`: dopasowanie modelu do skanu z gogli
- `src/dzungla.js`, `pyl.js`, `dzwieki.js`, `straz.js`, `panel.js`, `main.js`: dżungla, kurz, dźwięk, siatka ostrzegawcza, panel, start
- `narzedzia/`: skrypty Pythona, którymi powstały modele dinozaurów i roślin (`wypiecz.py`, `rosliny.py`)

## Pochodzenie

- Model pokoju `assets/salon_na_skan.glb` pochodzi z repozytorium `vr-brainstorm` (tryb Kostucha, „Twój pokój”), a sposób
  dopasowania do skanu z `vr-brainstorm` i `room-scanner`.
- Dinozaury, dżungla i wszystkie dźwięki powstały w tym repozytorium, bez cudzych nagrań i modeli.
- Tryb rakiety: Ziemia, okolice Kołobrzegu i kosmos pochodzą z `vr-cosmos`, miasto z `vr-brainstorm` (tryb Godzilla).
  Dane: © OpenStreetMap contributors i Overture Maps (ODbL); Contains modified Copernicus Sentinel data 2025;
  © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium;
  NASA; Solar System Scope (CC BY 4.0).
- Biblioteki: three.js (MIT) i Rapier (Apache 2.0), licencje w `vendor/`.
