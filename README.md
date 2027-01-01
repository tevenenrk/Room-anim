# Animacje w pokoju

Animacje VR i „mój pokój” na gogle Quest (WebXR), do obejrzenia też na komputerze i telefonie.

Wszystko jest po polsku i po angielsku: przycisk *English* / *Polski* na stronie albo `?lang=en` w adresie. Wybór zostaje zapamiętany.
Everything is available in English: use the *English* button or add `?lang=en` to the address.

## Menu

`index.html` to menu główne (`src/menu.js`, układ i nazwy w `src/tryby.js`):

- **Makieta**: Kołobrzeg (`kolobrzeg.html`) albo Prenzlau (`makieta.html`).
- **Pokój**: lista pokoi.
  - **Salon** jest wbudowany i ma wszystkie animacje: Dinozaury (`dinozaury.html`), Rakieta (`rakieta.html`), Magiczny pokój (`magia.html`), Gość (`gosc.html`), Tryb straszny (`strach.html`), Superbohater (`bohater.html`).
  - **Biuro** też jest wbudowane i ma te same animacje. Rakieta startuje stamtąd z Prenzlau (widz siedzi obok flipcharta), a w pozostałych trybach widz siedzi tyłem do lodówki (`src/widz.js`).
  - **Własny pokój** ma Magiczny pokój i Gościa. Dinozaury, rakieta, tryb straszny i Superbohater są ułożone pod Salon i Biuro.
  - **Nowy pokój** otwiera przygotowanie (`skaner.html`): skan i zdjęcia, paczka dla AI, model. Pokój bez modelu wraca z listy w to samo miejsce.

Pokoje są zapisane tylko w przeglądarce, w której powstały. To samo menu jest na tabliczce w goglach pod przyciskiem *Menu*.

Same makiety, bez pokoi, mają osobny adres: `gra.html` (opis niżej, „Gra: same makiety”).

## Pokój w dżungli (dinozaury)

Stoisz w swoim pokoju, a jego model leży dokładnie na prawdziwych ścianach.

| Czas | Co się dzieje |
|---|---|
| 0–5 s | nic |
| 5–13 s | zbliżające się kroki, drży lampa, na ścianie pojawiają się pęknięcia |
| 13 s | stopa diplodoka rozbija ścianę z telewizorem i kawałek sufitu, widać prehistoryczną dżunglę |
| 20–42 s | diplodok zagląda przez dziurę, ryczy i odchodzi |
| 38–60 s | ryk w głębi lasu, kroki z prawej strony; tyranozaur nadchodzi bokiem zza drzew, zauważa widza i odwraca się do pokoju |
| 60–128 s | ryczy, wsadza łeb do środka i po kolei niszczy pokój: ściana, sufit, meble, okna, druga strona ściany |
| 128–165 s | ryk tuż przed widzem i odejście w prawo, między drzewa |

Czasy są przybliżone, bo aktorzy ustawiają się do miejsca, w którym stoisz.

W **Biurze** (`dinozaury.html?pokoj=biuro`) siedzisz tyłem do lodówki, a pada ściana naprzeciwko. Pokój jest głębszy, więc tyranozaur wchodzi do środka. Miejsca i ustawienia obu pokoi są w `src/miejsca_dino.js`.

## Uruchomienie

Gogle wymagają adresu `https`. Najprościej włączyć GitHub Pages: *Settings → Pages → Deploy from a branch*,
gałąź z tym kodem, folder `/ (root)`. Strona pojawi się pod `https://tevenenrk.github.io/Room-anim/`.

1. Na Quest zrób skan pokoju: *Ustawienia → Przestrzeń fizyczna*.
2. Otwórz stronę w przeglądarce Quest, wejdź w **Pokój → Salon → Dinozaury** i wybierz **Twój pokój na skanie**. Zgódź się na dane przestrzeni.
3. Model jest półprzezroczysty, więc widać, czy pasuje. Celuj w panel i naciśnij **START**.

Na komputerze wystarczy dowolny serwer plików, np. `python3 -m http.server`, i przycisk **Podgląd na ekranie**.

### Gdy model nie pasuje

- **Obróć o 180°**: pokój jest prostokątem i bez drzwi czy okien w skanie da się go pomylić z odwróconym.
- **Dopasuj ręcznie**: prawa gałka przesuwa, lewa obraca. Poprawka zapisuje się w przeglądarce.
- **Usuń poprawkę** wraca do samego skanu, a **Zeskanuj pokój** uruchamia skanowanie w goglach.

### Sterowanie

- Gogle: spust wybiera, B lub Y przerywa.
- Komputer: mysz rozgląda, WASD to ruch, spacja startuje, Esc przerywa.
- `dinozaury.html?t=60` zaczyna od 60. sekundy.

## Rakieta z salonu

`rakieta.html`, drugi tryb w tym samym pokoju. Oglądaj go na siedząco, z kanapy.

| Czas | Co się dzieje |
|---|---|
| 0:05 | telewizor odlicza od 5 |
| 0:10 | zapłon, pokój pęka, a od 0:12 rozpada się ściana z telewizorem, sufit, boczne ściany i podłoga do stolika |
| 0:21 | start z plaży w Kołobrzegu, widok na miasto i katedrę |
| 0:47 | obrót na zachód, 1:24 orbita |
| 2:02 | zejście z orbity, pokój obraca się i widać rakietę od tyłu |
| 2:33 | Księżyc, potem planety, gwiazdy, Droga Mleczna, galaktyki i granica widzialnego Wszechświata (4:32) |

### Pasek czasu

- Naciśnij oś, żeby przewinąć w dowolną stronę. Cały obraz wynika z chwili na osi, więc pokój też składa się z powrotem.
- **Tempo i zwolnienia** otwiera resztę: tempo całości od ×0,2 do ×5 i zwolnienia w wybranych miejscach.
- **Dodaj tutaj** wstawia zwolnienie (pomarańczowa górka: wyższa zwalnia mocniej, szersza dłużej). Naciśnięta górka robi się
  żółta, można ją przeciągnąć albo zmienić przyciskami. **Zapisz** zostawia ustawienia w tej przeglądarce.

Gogle: A albo X pauza, B albo Y chowa i pokazuje pasek, prawa gałka ◀ ▶ przewija, ▲ ▼ zmienia tempo.
Komputer: spacja, strzałki, Esc. `?t=156` zaczyna od wybranej sekundy.

### Pliki

- `src/rakieta/lot.js`: tor lotu, czasy scen i domyślne zwolnienia; `czas.js`: tempo i zwolnienia; `pasek.js`: wygląd paska
- `src/rakieta/rozpad.js`: rozpad pokoju. Fizyka jest nagrana w `assets/rakieta/rozpad.bin`; po zmianie pokoju, planu rozpadu albo
  chwil w `lot.js` uruchom `node narzedzia/nagraj_rozpad.mjs salon` i to samo z `biuro`
- `src/rakieta/rakieta.js`: rakieta, stanowisko, dym, korony drzew; `kosmos.js`: od Księżyca po granicę Wszechświata
- `src/rakieta/dzwiek.js`: głośność w czasie i lista dźwięków; `narzedzia/dzwieki_rakiety.py` tworzy pliki
- `src/rakieta/main.js`: składanie obrazu, gogle, sterowanie; `src/ziemia/`: Ziemia i Kołobrzeg; `src/miasto/`: miasto
- `narzedzia/test_czasu.mjs`: test paska, tempa i zwolnień

## Rakieta z biura

Ta sama strona `rakieta.html`, gdy w menu wybrane jest Biuro (albo z dopiskiem `?pokoj=biuro`). Usiądź na krześle obok flipcharta, twarzą do drzwi. Patrzysz wtedy równolegle do Brüssower Allee, w stronę starego miasta.

| Czas | Co się dzieje |
|---|---|
| 0:05 | odliczanie na ścianie obok drzwi |
| 0:10 | zapłon, od 0:12 pada ściana z drzwiami, za nią cały budynek: korytarz, piętro, dach i hala, na końcu sufit, boczne ściany i podłoga przed widzem |
| 0:21 | start, widok na ulicę, plac maszyn i całe Prenzlau z jeziorem |
| 0:47 | obrót na zachód, dalej jak w rakiecie z Salonu |

- `src/rakieta/salon.js` i `src/rakieta/biuro/odmiana.js`: wszystko, czym różnią się oba starty (miejsce widza, ekran, plan rozpadu, teksty)
- `src/rakieta/biuro/miejsce.js`: gdzie budynek stoi na mapie; `budynek.js`: jego wnętrze, elewacja i rozpad; `otoczenie.js`: drzewa, latarnie, maszyny, auta i trawa z bliska; `swiat.js`: miasto, teren, chmury i Ziemia razem
- Miasto jest to samo co w makiecie Prenzlau. Dalszy teren (26 × 26 km) i mapę Uckermark tworzą skrypty `narzedzia/biuro/`, w kolejności numerów
- Rozpad pokoju nagrywa `node narzedzia/nagraj_rozpad.mjs biuro`

Położenie budynku, dachy, drzewa przy ulicy i plac maszyn są według zdjęcia lotniczego i danych o budynkach. Wnętrze reszty budynku (poza biurem) jest zmyślone.

## Makieta Prenzlau

`makieta.html`, trzeci tryb: Prenzlau od brzegu jeziora Unteruckersee po ulicę An der Baumschule w skali 1:1000 (3,6 km², na stole około 2,8 × 2,9 m).
Makieta składa się z czterech arkuszy. Stare miasto pokazuje się pierwsze, reszta dochodzi po kilku chwilach.
Szczegóły zależą od odległości: z bliska widać rynny, okna dachowe i gzymsy, dalej kominy i lukarny, najdalej same bryły.
Nic się tu nie rozpada. Suwak zmienia godzinę od świtu do nocy, a wskazanie tabliczki otwiera opis miejsca.

- **Gogle:** *W moim pokoju* stawia stół w prawdziwym pokoju, *Samo VR* w spokojnym wnętrzu. Chwyt boczny albo spust przesuwa makietę, dwie ręce
  ją powiększają, prawa gałka obraca i podnosi, lewa zmienia godzinę, B lub Y chowa tabliczkę, A lub X nazwy. Skale: 1:1000, 1:500, 1:250, 1:100.
- **Śmigłowiec:** *Polataj śmigłowcem* (na stronie i na tabliczce w goglach) przenosi do skali 1:1. Dwa widoki: z kabiny i za maszyną. *Leć za mnie* prowadzi trasą nad miastem.
  Gogle i pad: prawa gałka lot do przodu, w tył i na boki, lewa w górę, w dół i obrót, A lub X zmienia widok, B lub Y tabliczka. Klawiatura: W/S, A/D, Q/E, spacja, Shift, C widok, P trasa, Esc koniec. Telefon: dwa krążki.
  Nad dachami i drzewami maszyna się zatrzymuje, lądować można na ziemi i płaskich dachach. Lot sięga około 1,8 km od środka makiety, a trasa automatyczna obejmuje całe miasto.
- **Spacer:** *Spacer po mieście* stawia przy wschodnim szczycie kościoła Mariackiego, a ze śmigłowca można też wysiąść po lądowaniu. Dwie trasy prowadzą same chodnikami:
  znad jeziora do kościoła (760 m) i wzdłuż murów od Steintorturm do Stettiner Torturm (970 m). Z przechodniami można rozmawiać tak jak w Kołobrzegu (*Rozmowy*, własny klucz Gemini w przeglądarce).
- **Telefon i komputer:** przeciąganie obraca, dwa palce (albo prawy przycisk myszy) przesuwają, szczypanie lub kółko przybliża.

Z bliska działa tu to samo co w Kołobrzegu, zależnie od odległości i tego, czy dane miejsce widać: ludzie i psy, auta, które hamują przed przechodzącym, krawężniki, drzewa z liśćmi, trawa, okna
z wnętrzami, zwierzęta, place zabaw, pranie, żaglówki, plaża z latawcami, pociąg. Osobno dla Prenzlau są: ulice brukowane tam, gdzie podaje je mapa, mur miejski z polnych kamieni,
okna kościołów z laskami i ołowianymi szybkami, kamienny brzeg jeziora, przystanki ze znakiem H i niemieckie tabliczki, skrzynki i apteki.
Z mapy są: nazwy ulic, sklepów i lokali, przystanki, większość ławek, kosze, place zabaw, tory. Wygląd szyldów, rozstaw drobiazgów, ludzie, zwierzęta, pranie i rozkład jazdy są zmyślone.
Szyldy stoją na najbliższej wolnej ścianie, więc nie zawsze dokładnie nad prawdziwymi drzwiami.

Skąd co pochodzi: kształt i wysokość budynków z dachami to bryły LoD2 urzędu geodezyjnego Brandenburgii, teren jest z pomiaru co 1 m, drzewa stoją tam,
gdzie widać je w modelu powierzchni, a kolor dachów, gruntu i zasięg trzcin jest ze zdjęcia lotniczego. Ulice, woda i mury są z mapy. Kominy, lukarny i nadbudówki
na dachach stoją tam, gdzie pokazuje je model powierzchni co 0,2 m. Kolory elewacji, okna, balkony, rynny, okna dachowe, gzymsy, auta i latarnie są dobrane tak, żeby pasowały do miejsca. Zabytki (`narzedzia/makieta/zabytki.mjs`) mają wymiary z opisów, a detale uproszczone.

- `src/makieta/`: `main.js` obsługa, `miasto.js` budynki i zieleń, `arkusze.js` podział na arkusze, `swiatlo.js` pory dnia i cienie, `scena.js` rama i stół, `nazwy.js` tabliczki, `tablica.js` panel w goglach, `lot.js` lot i sterowanie, `smiglowiec.js` maszyna z kabiną, `okolica.js` niebo i teren 4 × 4 km, `silnik.js` dźwięk
- `narzedzia/makieta/`: `pobierz.py` → `urzad.py` → `podloze.py` → `dachy.py` → `nadstawki.py` → `budynki.mjs` → `swiatlo.py` → `daleko.py` dla każdego arkusza (zmienna `ARK=0..3`, zarys w `arkusz.py`), potem `okolica.py` → `ruch.py`; razem tworzą `assets/makieta` (pliki `.bin` i `plan.json` pakuje się `gzip -9n`)
- `narzedzia/makieta/blisko.sh`: wszystko, co widać z chodnika (krawężniki, mapa chodzenia, zieleń, bruk, trasy, szyldy); korzysta ze skryptów `narzedzia/kolobrzeg/` ze zmienną `MIASTO=prenzlau`
- Dane: © autorzy OpenStreetMap (ODbL), Overture Maps Foundation, Esri Community Maps, Microsoft ML Buildings;
  © GeoBasis-DE/LGB, [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0), dane przetworzone (LoD2, DGM, bDOM, DOP z data.geobasis-bb.de)
- Opisy zabytków: prenzlau.eu, prenzlau-tourismus.de, uckermark-region.de, uckermark-kirchen.de, Wikipedia (Marienkirche, lista bram i wież w Brandenburgii)

## Makieta Kołobrzegu

`kolobrzeg.html`, czwarty tryb: Kołobrzeg od plaży i mola po starówkę, stadion i I LO w skali 1:1000 (2,2 × 2 km). Ta sama obsługa i ten sam lot
śmigłowcem co w Prenzlau, tu też nic się nie rozpada. Najdokładniej zrobione są starówka (katedra, ratusz, Baszta Lontowa, kamienice),
Hala Milenium z basenem i stadionem oraz I Liceum im. Mikołaja Kopernika. Dalej: latarnia morska, molo, Hotel Bałtyk, Pomnik Zaślubin, port, dworzec, reduty i kościoły.

Skąd co pochodzi: obrysy budynków, ulice i woda są z mapy, teren z pomiaru wysokości, drzewa z satelitarnej mapy koron, a wysokości budynków z mapy,
z atlasu budynków albo z liczby pięter. **Wymyślone, żeby pasowały do miejsca:** elewacje zwykłych domów, kolory, okna, statki, kutry, pociągi, kosze i parawany na plaży,
parasole na rynku, ludzie, auta, ławki i latarnie. Zabytki mają wymiary z opisów, a detale uproszczone; stron, których nie ma na zdjęciach, trzeba było się domyślić.

### Na ziemi: ludzie, auta i rozmowy

Nisko nad miastem i na ziemi pojawiają się przechodnie i jadące auta. Po wylądowaniu przycisk **Wysiądź** (klawisz F) stawia Cię na ulicy i możesz chodzić.
Podejdź do kogoś albo naciśnij **Zagadaj** (T, w goglach A lub X), a ta osoba się odwróci i przywita. Z kluczem Gemini odpowiada głosem na pytania o miasto i drogę,
prowadzi do wybranego miejsca, oprowadza, idzie z Tobą, wsiada do śmigłowca i mówi, dokąd lecieć. Bez klucza to samo robią przyciski, ale postać zna tylko gotowe zdania.
Wszystkie osoby są zmyślone. Sklepy i lokale pochodzą z mapy (Overture, OpenStreetMap) i mogły się zmienić.

- `src/makieta/ulice.js`: sieć chodników i wyznaczanie tras, `ludzie.js`: przechodnie, `auta.js`: ruch uliczny, `pieszo.js`: chodzenie, `rozmowca.js`: co rozmówca wie i umie
- `narzedzia/kolobrzeg/miejsca.mjs`: Skwer Pionierów z fontanną (w stanie sprzed przebudowy zaczętej w lipcu 2026), komenda policji (obrys, piętra i wejście z mapy, elewacja przybliżona, bo nie ma zdjęcia) i Pomnik Zaślubin z Morzem
- `narzedzia/kolobrzeg/piesi.py`, `chod.py`, `krawezniki.py`: chodniki, miejsca i krawężniki z mapy

### Mosty i kładka przy dworcu

Każdy z mostów na Parsęcie i Kanale Drzewnym ma własny kształt według zdjęć, a nie jeden wspólny wzór:

- **most Portowy**: dwa białe łuki z wieszakami i stężeniami, estakady na słupach po obu stronach, czerwone balustrady i ścieżka rowerowa; po zmroku łuki świecą na fioletowo i biało,
- mosty kolejowe z kratownicami, żółto-niebieskie i biało-niebieskie poręcze mostów na ul. Solnej, kute balustrady na Łopuskiego, kamienne filary, przepusty pod ulicami,
- **kładka nad torami przy dworcu**: trzy biegi schodów (także na peron), szyby wind, niebieskie balustrady z siatką i kuliste lampy.

Po moście Portowym i kładce można przejść, a także przejść pod nimi. Auta jadą po łuku jezdni w górę i w dół.
Przebieg mostów pochodzi z mapy, a wygląd ze zdjęć. **Dobrane na oko:** wysokości płyt i łuków, przekroje belek, rozstaw słupów i słupków, mniej znane boki mostów oraz natężenie nocnego światła.
Szyby wind są tylko do oglądania, windy nie jeżdżą.

- `narzedzia/kolobrzeg/mosty.py`: przebieg i wysokości, `mosty.mjs`: modele; ażurowe balustrady rysuje `src/makieta/azury.js` z `azury.json.gz`
- `chod.py`, `piesi.py`: drugi poziom chodzenia (nad i pod mostem) → `pod.bin.gz`

### Ulica Zygmuntowska

Domy przy Zygmuntowskiej (dawny Haberlingplatz na Wyspie Solnej) mają własne bryły zamiast domów z generatora (`narzedzia/kolobrzeg/zygmuntowska.mjs`):

- **rząd nr 14→3 po stronie Parsęty** (lata 20.): dwie kondygnacje na wysokim cokole, czerwona mansarda z białymi lukarnami, wysoki trójkątny szczyt nad środkiem, wejście ze schodkami i daszkiem, balkon, żywopłot ogródka; barwy tynków po kolei jak na zdjęciach (szare, białe, żółtawy nr 8, łososiowy nr 7, różowy nr 4, czerwonawy trzykondygnacyjny nr 3),
- **rzędy 30→37 i 41→45 po stronie Kanału Drzewnego**: wieżyczki klatek schodowych z daszkami (30–33), dwa półkoliste szczyty nr 34, żółty nr 41 z okrągłym szczytem, trzykondygnacyjne 43–45 z pasami cegły,
- **nr 46**: długi dom z ceglanym cokołem i ceglanymi filarkami między oknami, pod ciemnoczerwonym dachem dwuspadowym,
- **wieżowce 15, 16, 17, 29, 40a i żółty przy Łopuskiego**: dwanaście kondygnacji, od południa pasy balkonów, szczyty ślepe; 15 biały z niebieskimi płytami, 17 biały z zielonymi, 16 i 29 w surowej szarobeżowej płycie,
- **Karczma Solna** (nr 24): parterowa, z jasnych bali, ciemnoczerwone ramy okien, wielki ciemny dach; **przedszkole** (nr 38) pod szarozielonym dachem; **pawilon** (nr 40) biały z zielonym pasem.

Obrysy i wysokości pochodzą z mapy, wygląd ze zdjęć z fotopolska.eu (2015–2026). **Dobrane na oko:** numery domów przypisane po kolejności w rzędzie, barwy domów 4–13, podziały okien, wysokości szczytów. **Nie odtworzone:** segmenty 18–21 nad rzeką (nie udało się ich pewnie wskazać na mapie), płoty ogródków, lampy z dwiema kulami, narożny blok Łopuskiego 34.
Ortofotomapy z Geoportalu nie dało się pobrać z tego środowiska, więc dachów nie porównano ze zdjęciem lotniczym.

### Z bliska: całe miasto, nie tylko trasy

Im bliżej jesteś i im lepiej coś widać, tym więcej się tam rysuje i rusza. Tego, co zasłaniają domy albo co masz za plecami, makieta nie rysuje wcale, i stąd bierze się zapas na szczegóły.

| Odległość | Co się pojawia |
|---|---|
| do 25 m | źdźbła trawy, kwiaty, motyle, spadające liście, po zmroku świetliki |
| do 45 m | detale przedmiotów, koty na podwórkach, wróble |
| do ok. 70 m | okna z głębią, zasłonami i roślinami, gołębie zrywające się spod nóg, psy na smyczy |
| do 110 m | znaki, hydranty, kosze, rowery, hulajnogi, donice, grządki, rzeczy na plaży i w porcie, pranie, huśtawki i karuzele |
| do 130 m | mewy na ziemi, kaczki i łabędzie |
| do 190 m | drzewa z gałęzi i liści poruszane wiatrem, flagi |
| dalej | mewy i jerzyki w powietrzu, latawce (600 m), pociąg z postojem na stacji (ok. 1 km), statki; nocą obracające się światło latarni morskiej |

Rozmieszczenie i zachowanie tych rzeczy jest **zmyślone**: mapa mówi tylko, gdzie jest chodnik, trawnik, plaża, plac zabaw, tor i sklep.

- `src/makieta/widok.js`: co zasłaniają domy, `zblizenie.js`: wspólny rozdzielacz, `trawa.js`, `drzewa.js`, `drobiazgi.js` (przedmioty i ślady na ziemi), `zycie.js` (ptaki, psy, pociąg, statki, flagi)
- `narzedzia/kolobrzeg/bliskie.py`: `zaslona.webp`, `zielen.bin.gz`, `zycie.json.gz`; `szwy.py`: wyrównanie światła na złączeniach czterech arkuszy; `brzeg.py`: odległość od brzegu liczona wspólnie dla czterech arkuszy (bez tego głębia wody w porcie urywała się na ich styku prostą kreską)

### Trasa: molo → ratusz

Przycisk **Trasa: molo → ratusz** (w goglach na tablicy) przenosi pod molo i prowadzi pieszo pod ratusz: około 2 km przez promenadę, ul. Dworcową,
Armii Krajowej i Ratuszową, z końcem przed fontanną i schodami ratusza. **Prowadź** (klawisz G) włącza i wyłącza prowadzenie; przytrzymanie „do przodu” to bieg, „do tyłu” postój.
Rozglądać się można cały czas, w goglach prowadzenie tylko przesuwa, nie obraca. Prowadzony nie zaczepia sam mijanych ludzi (T dalej działa).

Ta trasa jest dopracowana do oglądania z wysokości oczu:

- szyldy sklepów i lokali z prawdziwymi nazwami z mapy (wygląd szyldów zmyślony), tabliczki z nazwami ulic, znaki przejść, potykacze,
- kosze, stojaki rowerowe, słupki, donice z drzewkami, kamienne donice z ławkami na ul. Gierczak (z murków zaznaczonych na mapie), bordowy pas deptaka,
- płyty promenady z czerwonawymi pasami, a na placu Ratuszowym drobna kostka w łuki z pasami płyt,
- ratusz według zdjęć: pomarańczowoczerwona cegła, skrzydła z blankami i kwadratowymi wieżami, zielone dachy, taras ze schodami, herby i balkon na wieży,
  kula z czarnego granitu w fontannie, tuje w donicach,
- korony drzew z bliska mają dodatkowe warstwy liści, auta mają opony, nadkola, słupki i tablice.

Rozmieszczenie drobiazgów jest zmyślone; budynki, ulice, murki, ławki, latarnie i nazwy lokali pochodzą z mapy. Dom na środku placu Ratuszowego, którego nie ma,
został usunięty (`USUN` w `podloze.py`), a tam, gdzie ulica przechodzi pod budynkiem, powstaje brama ze sklepieniem (`brama` w `budynki.mjs`).

### Trasa: molo → latarnia

Drugi przycisk, **Trasa: molo → latarnia** (w goglach „Do latarni” na tablicy), prowadzi bulwarem Jana Szymańskiego wzdłuż plaży pod latarnię morską: około 550 m,
z końcem na placu przed murem fortu. Działa tak samo jak trasa do ratusza, a z tablicy można w każdej chwili przejść z jednej trasy na drugą.

Bulwar i okolica latarni są dopracowane według zdjęć z Wikimedia Commons (kategorie „Jan Szymański boulevard in Kołobrzeg”, „Kołobrzeg Lighthouse”,
„Poland's Wedding to the Sea monument in Kołobrzeg”):

- szara kostka z ciemnymi falistymi pasami i obrzeżem, od plaży betonowy murek ze stalową barierką, zejścia z desek z poręczami i niebieską tablicą,
- od lądu niski kamienny murek pod drzewami, ławki przodem do morza, kosze, stoiska malarzy (obrazy oparte o murek, sztalugi, wieszak z chustami), wózki pod parasolami,
  głaz „Bulwar im. J. Szymańskiego” z kotwicą przy molo, budka z goframi,
- restauracje koło latarni: cegła i drewno, przeszklony parter, taras piętra z pergolą; naprzeciw nich tarasy nad plażą z białymi parasolami, stolikami i krzesłami;
  szyldy z prawdziwymi nazwami lokali z mapy,
- latarnia: ceglany pierścień muru z fryzem arkadek i czarną balustradą (obrys z mapy), taras do fortu, wieżyczka z daszkiem nad drzwiami, tablica „Zginęli na morzu”
  z tablicami pamiątkowymi, pomnik rybaka na cokole, plac z czerwonego klinkieru; wieża bez lizen, z fryzem pod galerią, białą nadbudówką i laterną pod ciemnym stożkiem.

Z mapy pochodzą: przebieg bulwaru, obrysy budynków i muru fortu, ścieżki, ławki, latarnie, nazwy lokali. Zmyślone albo dobrane na oko: rozstaw ławek, stoisk, parasoli i zejść,
wzór pasów na kostce, wygląd restauracji i budek, postać rybaka, miejsce tablicy i wieżyczki na murze (na mapie mur ma od wschodu przerwę; tu jest zamknięty ścianą z tablicą).
Teren pod latarnią jest wyrównany w `podloze.py`: dane wysokościowe mają tam dwumetrowy garb, którego na zdjęciach nie ma.

- `narzedzia/kolobrzeg/bulwar.mjs`: murek, barierki, zejścia, ławki, stoiska, tarasy, restauracje i budka przy bulwarze; latarnia z murem jest w `morskie.mjs`
- `narzedzia/kolobrzeg/trasa.mjs` zapisuje też `assets/kolobrzeg/trasa2.json`; trasy są wypisane w `src/makieta/miasta.js` (`trasy`)

- `narzedzia/kolobrzeg/trasa.mjs`: przebieg trasy po sieci chodników → `assets/kolobrzeg/trasa.json`
- `narzedzia/kolobrzeg/szyldy.py`: szyldy, tabliczki i znaki przy trasie → `szyldy.json.gz`, rysuje je `src/makieta/szyldy.js`

- `src/makieta/miasta.js`: dane obu miast, `src/makieta/kolobrzeg.js`: morze, plaża, bruk i tabliczki. Reszta silnika jest wspólna z Prenzlau.
- `narzedzia/kolobrzeg/`: `zrob.sh` robi całość. `starowka.mjs`, `sport.mjs`, `morskie.mjs`, `zygmuntowska.mjs` to obiekty robione osobno, `mosty.mjs` to mosty i kładka, `drobne.mjs` to port, plaża, latarnie i ławki,
  `budynki.mjs` pozostałe domy. Wynik trafia do `assets/kolobrzeg` (pliki binarne są spakowane).
- Dane: © autorzy OpenStreetMap (ODbL), Overture Maps Foundation; teren: Mapterhorn z danych GUGiK; drzewa: Meta Canopy Height v2 (CC BY 4.0);
  wysokości: GlobalBuildingAtlas, TUM
- Opisy miejsc: rowery.wzp.pl, eturystyka.wzp.pl, structurae.net, kolobrzeg.eu, lokopernik.pl, bryla.pl, Wikipedia (molo, latarnia, katedra); mosty: Wikimedia Commons (Bridges in Kołobrzeg), informacje.kolobrzeg.pl, ulica Zygmuntowska: fotopolska.eu (strona ulicy i jej obiektów), zabytki.kolobrzeg.eu (baza zabytków, domy mieszkalne); fotopolska.eu

## Gra: same makiety

`gra.html` to osobne wejście bez pokoi: dwie karty, Kołobrzeg i Prenzlau. Otwierają te same strony makiet z dopiskiem `?gra` (`kolobrzeg.html?gra`, `makieta.html?gra`): nie ma wtedy pokoju wokół stołu,
przycisku „W moim pokoju” ani menu pokoi w goglach, a „‹ Menu” wraca do `gra.html`. Strona ma manifest (`gra.webmanifest`, ikony w `assets/gra`), więc na Androidzie da się ją dodać do ekranu głównego
i otwiera się wtedy na pełnym ekranie, poziomo. Nie działa bez sieci: makiety są za duże, żeby je trzymać w pamięci telefonu.

**Ładniejsza grafika na ekranie** (obie makiety, w locie, na spacerze i w aucie; telefon i komputer, bez gogli). Wiersz „Grafika: ładna / szybka” w Ustawieniach przełącza ją i zapamiętuje wybór. Składa się z czterech części:
ostra mapa cieni ok. 50 m wokół gracza (liczona od nowa po przejściu ok. 8 m, po zmianie pory dnia i po rozbiciu czegoś), wypukłość i połysk bruku i ścian, odbicia ulicy w szybach i na autach (mały sześcian 96–160 px,
jedna ściana na klatkę) oraz osiem najbliższych latarni jako źródła światła z poświatą. Na końcu obraz dostaje przyciemnienie zakamarków, poświatę nocą i lekkie wyostrzenie. Gdy klatki trwają średnio ponad 23 ms, strona
sama po kolei zmniejsza rozdzielczość, wyłącza przyciemnienie, odbicia i obróbkę obrazu. Adres z `?bezgraf` wyłącza całość do porównań. Kod: `src/makieta/grafika.js` i `src/makieta/swiatlo.js` (`GRAF`).

**Auto na wezwanie** (obie makiety, także bez `?gra`). Na spacerze „Przywołaj auto” (klawisz J) wyznacza drogę po jezdni do miejsca 4–8 m od Ciebie; auto startuje do 75 m dalej, podjeżdża i hamuje,
także przed Tobą, gdy staniesz mu na drodze. Gdy stoi, „Wsiądź do auta” (F) sadza Cię za kierownicą. Jazda: W/S i A/D, Spacja to hamulec ręczny, na telefonie lewy krążek to gaz i hamulec, prawy to skręt, w goglach prawa gałka
albo spusty. Kamerę (z tyłu albo z oczu) przełącza C, w goglach A/X. „Wysiądź z auta” (F) stawia Cię przy drzwiach. Kod: `src/makieta/woz.js` i `src/bohater/auto.js` (jazda), `auto_model.js` (bryła czerwonego coupé, zmyślona marka), `auto_mat.js` (lakier, szyby, wnętrze, światła, wgniecenia).

**Zderzenia.** Każde auto w pobliżu gracza jest bryłą z masą, prędkością i obrotem (`src/bohater/fizyka.js`). Uderzone auto, zaparkowane albo jadące, odskakuje i obraca się zależnie od miejsca i siły uderzenia,
może popchnąć następne, ma wgniecenie i migające światła awaryjne. Potrącone auto z ruchu po chwili wraca na swoją trasę, zaparkowane zostaje tam, gdzie stanęło, dopóki gracz nie odjedzie. Budynek nie zatrzymuje auta:
kieruje je wzdłuż ściany, a po uderzeniu prosto w mur auto się odbija i z wciśniętym gazem samo się wykręca. To celowo łagodniejsze od prawdziwej fizyki. Kod: `src/makieta/zderzenia.js`, a w `auto.js` metoda `odbij`.

**Ustawienia** (przycisk na górze ekranu, w goglach na tablicy). Kamera „z tyłu” albo „z oczu” obowiązuje tak samo pieszo, w aucie i w śmigłowcu; gogle mają osobny wybór i zaczynają „z oczu”. Drzewa między kamerą z tyłu a postacią,
autem albo śmigłowcem rozstępują się w shaderze (`ROZSTAP` w `src/makieta/drzewa.js`), a kamerę do gracza dosuwają tylko ściany. Na górze jest wybór trybu: Zwiedzanie albo Rozwałka.
W Rozwałce „Ludzie przed autem: zawsze zdążą uciec” sprawia, że przechodnie odskakują przed każdym autem i nikogo nie da się potrącić. Tam też wybiera się policję (*bez policji*, *łagodna*, *zwykła*, *zawzięta*) i nieśmiertelność: nic nie odbiera zdrowia, ale auto nadal może przewrócić gracza, a policja go zatrzymać. W goglach oba przełączniki są na tablicy.
Są tam też grafika, sterowanie autem na telefonie i wybór postaci gracza. Wybory zostają w pamięci przeglądarki. Kod: `src/makieta/ustawienia.js`.

**Wersja gry** (Kołobrzeg i Prenzlau; Ustawienia albo `gra.html`, a w adresie `?wersja=stara` lub `?wersja=nowa`). *Nowa*, domyślna, ma to, co wcześniej tylko Poligon: ruch z nagrań, upadki na prawach fizyki i dokładne auta, a do tego skoki, pływanie i spadochron. *Poprzednia* to ruch liczony i prostsze auta sprzed tych zmian.
Zmiana wczytuje stronę od nowa, a gracz wraca na to samo miejsce. Gdy gra zamknie się nagle, następnym razem strona proponuje poprzednią wersję, a po drugim razie z rzędu włącza ją sama; tak samo, gdy błąd powtarza się klatka po klatce. Kod: `src/makieta/wersja.js`, miasto włącza się polem `nowa` w `src/makieta/miasta.js`.

**Ruch postaci** (nowa wersja gry; `src/ludzie/rozped.js`, `src/ludzie/nagrania.js`, `src/makieta/pieszo.js`). Postać ma bezwładność: do pełnego biegu rozpędza się niecałą sekundę, tyle samo hamuje, na zakręcie zwalnia i kładzie się w łuk, a przy nawrocie najpierw wytraca prędkość. Wolniej biegnie pod górę, a przy widoku z oczu i podczas celowania także w bok i do tyłu. Stopa, która stoi, nie ślizga się po ziemi.

**Skoki, dachy, woda i spadochron** (tylko nowa wersja gry; `src/makieta/akro.js`). Skok: przycisk SKOK na telefonie, spacja na komputerze, X na lewym kontrolerze albo „Skok” na tablicy w goglach.
- Krótkie naciśnięcie daje niski podskok (ok. 0,45 m), przytrzymanie wyższy (ok. 0,7 m). Przed wybiciem postać ugina nogi, z rozbiegu odbija się z jednej nogi i po lądowaniu biegnie dalej.
- Przed barierką lub niskim murkiem postać przeskakuje na drugą stronę, a na mur, auto i inne rzeczy do ok. 2,7 m wspina się. Gdy nic nie stoi na drodze, zwyczajnie skacze.
- Śmigłowiec ląduje na każdym płaskim dachu. Po dachu się chodzi i można z niego zeskoczyć: do ok. 3 m postać ląduje na nogach, wyżej robi przewrót, a z dużej wysokości pada i po chwili wstaje.
- Do wody skacze się z brzegu (z rozbiegu na głowę) albo wchodzi z plaży. Postać pływa kraulem, a w miejscu utrzymuje się na wodzie. Na brzeg wychodzi sama, gdy się do niego podpłynie, albo po naciśnięciu skoku.
- „Wyskocz” w locie (F na komputerze) to skok ze śmigłowca; maszyna bez pilota spada bezwładnie, wybucha przy uderzeniu i zostaje z niej dymiący wrak (`src/makieta/wrak.js`; w trybie Zwiedzanie nikomu nic się nie dzieje). Następny śmigłowiec można od razu przywołać. Skok otwiera spadochron, stery go skręcają, a cofnięcie hamuje przed ziemią. W trybie Zwiedzanie czasza w razie czego otwiera się sama.
- Zderzenia liczą się z widocznych brył (`src/makieta/kolizje.js`), w kawałkach 32 × 32 m przygotowywanych po jednym przed graczem. Plusk i kręgi na wodzie: `src/makieta/plusk.js`; czasza, linki i dźwięki: `src/makieta/spadochron.js`.

**Łodzie** (nowa wersja gry; `src/makieta/lodz.js`). Przy brzegach Parsęty i w porcie w Kołobrzegu oraz na jeziorze w Prenzlau cumują motorówki. Podejdź albo podpłyń i wsiądź; „Do łodzi” przenosi do najbliższej.
Łódź ma bezwładność, przechyla się na zakręcie, kołysze na fali, zostawia ślad i odbija się od brzegów, pomostów i innych jednostek. Po puszczeniu steru zostajesz na pokładzie: łódź płynie dalej rozpędem i niesie Cię ze sobą, możesz po niej chodzić, wrócić za ster, przeskoczyć na brzeg albo na inną łódź. W trybie Rozwałka możesz stamtąd strzelać każdą bronią; za sterem broń jest schowana. Położenia łodzi: `lodzie` w `src/makieta/miasta.js`.

**Pływające jednostki z ludźmi** (`src/makieta/statki.js`, trasy w `src/makieta/rejsy.js`). W Kołobrzegu pływają statek wycieczkowy, kuter, jacht i pięć motorówek, w Prenzlau statek, jacht i dwie motorówki. Mają załogi i pasażerów, którzy rozmawiają, rozglądają się i machają.
Gdy podpłyniesz, zwalniają, żeby dało się na nie przeskoczyć. Po statku można chodzić, także schodami na górny pokład. Na motorówce z załogą możesz przejąć ster, a sternik wraca na miejsce, gdy go puścisz. Modele, ludzie i trasy są zmyślone; trasy omijają nabrzeża, filary i niskie mosty.

| Łódź | Komputer | Telefon | Gogle |
|---|---|---|---|
| wsiadanie i puszczenie steru | F | „Wsiądź do łodzi”, „Puść ster” | A albo tablica; X też puszcza ster |
| z pokładu: za ster, na brzeg, na inną łódź | F (zależnie od miejsca i kierunku patrzenia) albo spacja: przeskok | „Za ster”, „Wyjdź na brzeg”, „Przeskocz na łódź”, SKOK | A albo tablica; X: przeskok |
| broń na pokładzie (Rozwałka) | mysz i lewy przycisk, 1–5 wybór broni | OGIEŃ, obok zmiana broni | prawy spust, jak na lądzie |
| ster i gaz | WASD | kierownica i pedały | lewa gałka, prawy spust to gaz |
| do najbliższej łodzi | B | „Do łodzi” | „Do łodzi” na tablicy |

**Początek w wybranym miejscu** (`src/makieta/poczatek.js`). Kliknięcie albo dotknięcie makiety wbija pinezkę i otwiera okienko z nazwą ulicy lub zabytku oraz przyciskami „Zacznij tu pieszo” i „Zacznij tu śmigłowcem”. W goglach służy do tego krótkie naciśnięcie spustu na makiecie, a przyciski są na tabliczce (dłuższy spust dalej przesuwa makietę).
Gra zaczyna się w najbliższym wolnym miejscu: pieszy nie staje w budynku, w wodzie ani na jezdni, a śmigłowiec stoi na równym terenie. Gdy to miejsce jest ponad 40 m dalej, gra o tym mówi. „Spacer po mieście” i „Polataj śmigłowcem” bez pinezki zaczynają tam, gdzie dotąd.

**Ekran telefonu** (`src/makieta/telefon.js`). Na ekranie dotykowym widać tylko sterowanie i przyciski, które w tej chwili coś robią („Wsiądź do auta”, „Wyląduj”, „Zagadaj”). Reszta jest w panelu wysuwanym przyciskiem ☰ i podzielona na grupy: Pojazdy, Gra, Widok, Trasy z prowadzeniem, Pora dnia.
Nazwy ulicy nie ma na ekranie, a podpowiedzi znikają najpóźniej po 7 sekundach albo po dotknięciu. Na komputerze układ się nie zmienia.

**Mniejsze grzanie telefonu** (`src/makieta/plynnosc.js`). Na telefonie w Ustawieniach jest „Płynność”: Oszczędna (ok. 30 klatek na sekundę), Zrównoważona (domyślna: 60 na ekranie 60 Hz, 45 na 90 Hz, 40 na 120 Hz) i Maksymalna. Limit zawsze dzieli rytm ekranu bez reszty, więc odstępy między klatkami są równe.
Ekran startowy rysuje ok. 15 klatek na sekundę, gdy nikt go nie dotyka, a przy otwartych Ustawieniach jest ich 20. Komputera i gogli limit nie dotyczy.

**Dwa tryby** (przycisk „Tryb” na górze ekranu, w Ustawieniach, na tablicy w goglach i na stronie `gra.html`; wybór zostaje w pamięci przeglądarki, a `?tryb=rozwalka` w adresie go nadpisuje).
*Zwiedzanie* jest domyślne i bez przemocy: nie ma broni, bójek ani kradzieży, a ludzie zawsze zdążą uciec przed autem. *Rozwałka* włącza wszystko poniżej. Bez krwi: ludzie przewracają się jak lalki.

| Rozwałka | Komputer | Telefon | Gogle |
|---|---|---|---|
| celowanie | mysz (Esc oddaje kursor, klik w obraz łapie go znowu), prawy przycisk przybliża | samo, najbliższy człowiek, auto, samolot albo śmigłowiec policji | tylko ręką, bez pomocy: przyrządy na broni i kropka pokazują dokładnie miejsce trafienia, druga dłoń zaciśnięta przy lufie uspokaja broń |
| strzał, cios | lewy przycisk albo X | OGIEŃ | spust; pięścią uderza się naprawdę |
| zmiana broni | 1–5 albo kółko | okrągły przycisk obok | wciśnięta prawa gałka |
| przeładowanie | R | samo | lufa w dół |
| blok w bójce | prawy przycisk albo V | przycisk bloku | obie dłonie przy twarzy |
| kradzież auta | F | „Ukradnij auto” | przycisk na tablicy |

**Broń.** Pięści, pistolet, pistolet maszynowy, karabin i bazuka, a w śmigłowcu działko pod kadłubem. Pocisk leci z prawdziwą prędkością, zwalnia i opada, a broń jest przystrzelana na odległość celu, więc trafia tam, gdzie pokazuje celownik.
Przebija cienkie rzeczy, a od ścian i ziemi odbija się pod małym kątem (`src/makieta/pociski.js`). Człowiek reaguje zależnie od trafionego miejsca i siły. Broń kopie i wyrzuca łuski. Auta mają dziury i dym, a po kilku trafieniach wybuchają
i zostają spalone, dopóki gracz nie odjedzie. Strzały płoszą ludzi. Kod: `src/makieta/bron.js`, `src/bron/modele.js`, `src/bron/efekty.js`.

**Bazuka i ślady.** Rakieta leci 125 m/s, zostawia smugę i lekko skręca za celem w powietrzu. Po wybuchu na ścianie i drodze zostaje osmalenie, które naprawdę kładzie się na bryle (34 promienie na klatkę), po dwóch, trzech minutach blednie, a najstarsze ustępują nowym: na komputerze jest ich najwyżej 28, na telefonie 16.
Wszystkie rysują się jednym wywołaniem. Kod: `src/bron/osmalenia.js`.

**Samoloty** (oba tryby). Awionetka, samolot turbośmigłowy i odrzutowy przelatują co jakiś czas, w locie śmigłowcem najczęściej. W Rozwałce można je zestrzelić: dymią, spadają i wybuchają. Maszyny i barwy są zmyślone, pilotów ani pasażerów nie widać. Kod: `src/makieta/samoloty.js`.

**Uszkodzenia auta gracza** (oba tryby). Mocne zderzenia odbierają siłę silnika, auto dymi i ściąga na bok, a pasek u góry pokazuje, ile wytrzyma. W Rozwałce zniszczone auto płonie i po kilku sekundach wybucha. Nowe auto: „Przywołaj auto”. Kod: `src/makieta/uszkodzenia.js`.

**Mapka** (oba tryby). Okrągła, obrócona tak, że góra to kierunek patrzenia. Pokazuje gracza, jego auto i śmigłowiec, a w Rozwałce radiowozy, policjantów i śmigłowce policji; te spoza mapki świecą strzałką na brzegu. Pieszo widać około 50 m, w szybkim aucie do 260 m, w locie do 460 m.
Tło powstaje raz z mapy chodzenia, po kawałku. W goglach mapka jest na lewym nadgarstku. Kod: `src/makieta/minimapa.js`.

**Mysz** (oba tryby, komputer). Kamera idzie za myszą bez trzymania przycisku: pieszo, w aucie, łodzi i śmigłowcu. Kursor znika z początkiem gry, oddaje go Esc, panel ustawień i rozmowa.

**Wsiadanie** (oba tryby). Postać sama podchodzi do drzwi kierowcy, otwiera je, siada, zamyka i kładzie ręce na kierownicy; przy wysiadaniu na odwrót. Drzwi mają naprawdę wycięty otwór i zawias (`src/makieta/drzwi.js`),
a pozy liczy `src/makieta/wsiadanie.js`. W goglach z widokiem z oczu zamiast ruszania głową obraz na chwilę gaśnie. Między autami stojącymi za ciasno, żeby otworzyć drzwi, gracz siada od razu.

**Kradzież.** Można zabrać auto zaparkowane albo jadące. W zaparkowanym gracz wybija szybę łokciem i włącza się alarm. Jadące hamuje przed graczem, a kierowca zostaje wyciągnięty na ulicę: ucieka albo się bije.
Skradzione auto zachowuje swój wygląd, a jeździ jak auto gracza. Kod: `ukradnij` w `src/makieta/main.js`.

**Śmigłowce policji** (tylko Rozwałka). Gdy gracz leci śmigłowcem, od poziomu 3 goni go jeden śmigłowiec policji, a na poziomie 5 dwa (na telefonie zawsze najwyżej jeden). Trzymają się obok, omijają dachy i strzelają seriami. Śmigłowiec gracza ma swój pasek wytrzymałości: uszkodzony dymi, a zestrzelony zmusza do skoku ze spadochronem. Kod: `src/makieta/smig_policji.js`.

**Policja** (tylko Rozwałka). Strzały, ciosy, potrącenia, kradzieże, stłuczki i zniszczenia sumują się i dają poziom pościgu od 1 do 5: tyle lamp świeci na górze ekranu (w goglach na tabliczce przed oczami).

| Poziom | Radiowozy | Zachowanie | Szukają po zgubieniu |
|---|---|---|---|
| 1 | 1 | chcą zatrzymać, strzelają tylko do kogoś, kto sam atakuje | 13 s |
| 2 | 2 | strzelają do uciekającego | 20 s |
| 3 | 3 | strzelają od razu, taranują auto | 29 s |
| 4 | 4 | pistolety maszynowe i karabiny | 40 s |
| 5 | 5 | najszybsi, najcelniejsi, widzą najdalej | 54 s |

Tak jest przy policji *zwykłej*. *Łagodna* wolniej podnosi poziom, wysyła o jeden radiowóz mniej, strzela później i odpuszcza po 60% czasu. *Zawzięta* podnosi poziom szybciej, wysyła o jeden więcej, strzela już do uciekającego na poziomie 1 i szuka o 60% dłużej (tabela `ZAW`).

W każdym radiowozie jedzie dwoje policjantów. Kto stoi spokojnie, podnosi ręce i zostaje zatrzymany bez strzału; kto się wyrywa, musi uciec albo uderzyć. Zatrzymanie i utrata całego zdrowia kończą pościg: gracz zaczyna
kawałek dalej, bez auta i z czystym kontem. Żeby zgubić policję, trzeba zniknąć jej z oczu na podany czas. Od poziomu 2 świadkowie zgłaszają, dokąd pędzi gracz (co 16 s, na poziomie 5 co 5,5 s). Nowe auto, którego
policja nie widziała, pomaga: rozpoznają je dopiero z bliska. Radiowóz też można ukraść. Na telefonie i w goglach jadą najwyżej trzy radiowozy naraz. Kod: `src/makieta/policja.js`, wygląd w `src/makieta/radiowoz.js`.

**Bójki.** Zaatakowany przechodzień ucieka albo walczy: zasłania się, oddaje i po nokaucie wstaje. Gracz też może upaść, po chwili wstaje zdrowy. Kod: `src/makieta/bojka.js`, pozy w `src/ludzie/ruchy.js`.

**Bieg.** Postać domyślnie biega. Shift albo lekko wychylony krążek czy gałka to chód.

**Przejezdne ulice.** Auto ma osobną mapę przeszkód co 0,5 m (`jazda.bin.gz`, skrypt `narzedzia/kolobrzeg/jezdnie.py`). Drzewa błędnie rozpoznane na jezdni są usunięte, a drobne przedmioty na ulicy da się przewrócić.

**Kierownica na telefonie.** Na ekranie dotykowym w aucie jest kierownica (kręci się palcem, po puszczeniu wraca) i dwa pedały: przód i tył, czyli hamulec. Wiersz „Sterowanie autem” w Ustawieniach przełącza na dwa krążki i z powrotem,
a wybór zostaje w pamięci przeglądarki. Na telefonie jazda zaczyna się od widoku zza auta. Kod: `src/makieta/kierownica.js`.

**Rozjeżdżanie.** Auto przewraca lampy, znaki, słupki, kosze, ławki, donice, rowery, potykacze, skrzynki, wiaty przystanków i inne drobne rzeczy. Trafiony przedmiot znika z siatki miasta, a jego własne trójkąty
rozpadają się na luźne bryły (do czterech, na telefonie i w goglach do trzech), które lecą, odbijają się i zostają na ulicy. Naraz leży najwyżej 26 kawałków, na telefonie i w goglach 16. Przedmiot wraca na miejsce,
gdy gracz oddali się o ponad 190 m. Pomniki i rzeźby w Kołobrzegu są z tego wyłączone. Przy szybkiej grafice i w goglach cień przewróconej lampy może zostać na ziemi do zmiany pory dnia. Kod: `src/makieta/rozbite.js`, a listę przedmiotów
wbudowanych w bryły miasta (`rozbijane.json.gz`) liczy `narzedzia/kolobrzeg/rozbijane.mjs`; trzeba ją policzyć ponownie po każdej zmianie `bryly.bin`.

**Przechodnie i auto.** Potrąceni przewracają się jak lalki, bez krwi; po lekkim potrąceniu wstają i uciekają, po mocnym leżą, aż gracz odjedzie. Ludzie do 34 m od zdarzenia uciekają biegiem od auta,
siedzący najpierw wstają. Gdy auto oddali się od nich o około 60 m, idą dalej normalnie, a nowi przechodnie znów się pojawiają. Jeśli auto zostaje na miejscu, spokój wraca po około 45 s. Kod: `wypadki`, `panika` i `krokU` w `src/makieta/ludzie.js`.

**Śmigłowiec na wezwanie.** Pieszo albo z auta „Przywołaj śmigłowiec” (H): maszyna sama startuje, leci nad dachami i siada na najbliższym wolnym miejscu co najmniej 9 m od Ciebie
(to samo szukanie lądowiska co przy „Wyląduj”). Podpowiedź mówi, ile metrów dalej wyląduje. Przycisk zastąpił dawne „Wróć do śmigłowca”, które przenosiło gracza.

**Telefon.** Na niskim ekranie (telefon poziomo) krążki są w dolnych rogach, panel jest węższy i bez suwaka godziny w czasie gry, przyciski są mniejsze. Jest przycisk „Pełny ekran”.
Na ekranach dotykowych obraz liczy się najwyżej w 1,5 piksela na piksel CSS, a gdy klatki trwają ponad 27 ms, strona sama zmniejsza rozdzielczość, potem upraszcza miasto (`jakoscE()` w `src/makieta/main.js`).

## Magiczny pokój

`magia.html`: siedzisz w swoim pokoju i zaczynają się w nim dziać dziwne rzeczy. Przed startem przez półprzezroczysty model widać, czy pasuje do pokoju.
Tabliczka ze **START** stoi przed oczami; gdy gogle dopasują model do skanu pokoju albo gdy przez chwilę jej nie widać (jest za plecami), sama wraca przed oczy. Tak samo w Dinozaurach, Rakiecie i Gościu.
Po starcie przez 8 s jest zwykły obraz z kamer. Potem model nachodzi na niego powoli: połowa po 28 s, całość po 48 s. Pierwsze krasnoludki przychodzą, zanim model przestanie być przezroczysty.

| Czas | Scena |
|---|---|
| 0:00 | **Krasnoludki**: pukanie w ścianie, drzwiczki, gęsiego przez dywan |
| 0:51 | **Łoś** wychodzi ze ściany, przechodzi przez pokój i zagląda do choinki |
| 1:30 | **Czołg** rozbija ścianę z telewizorem i wjeżdża do środka |
| 2:06 | **Odbudowa**: krasnoludki składają ścianę i meble z powrotem |
| 2:39 | **Wróżki** wylatują z regału pod telewizorem |
| 3:17 | **Woda** leje się z telewizora aż do 1 m, pływają ryby, łódka z gazety i meble |
| 4:16 | **Choinka** lata po pokoju i wylatuje przez sufit |
| 5:03 | **Koniec**: krasnoludki się żegnają, a model znika |

Scenę można wybrać na stronie, na tabliczce w goglach albo klawiszami 1–7. Trasy krasnoludków, łosia, łódki i choinki liczą się same z rozstawienia mebli
i z miejsca, w którym siedzisz, więc tryb działa też z pokojem ze skanera. Bez choinki lata wysoka roślina, a gdy i jej nie ma, ta scena jest pomijana. Bez regału pod telewizorem wróżki wylatują spod ściany.

- `src/magia/scenariusz.js`: przebieg i czasy scen, `plan.js`: wyznaczanie tras, `swiatlo.js`: światło lampy, cienie, woda i otwory w ścianach
- `krasnale.js`, `los.js`, `czolg.js`, `wrozki.js`, `woda.js`, `las.js`, `rzeczy.js`, `dzwiek.js`: postacie, woda, zimowy las za ścianą, drobiazgi i dźwięk
- `narzedzia/magia/`: skrypty Pythona (Blender jako biblioteka `bpy`), którymi powstały modele, oraz muzyka i głosy. Krasnoludki mówią zmyślonym językiem.

## Tryb straszny

`strach.html`, w **Biurze** i w **Salonie**. W biurze siedzisz tyłem do lodówki, w salonie na kanapie przodem do telewizora. Zaczyna się zwykłym obrazem z kamer, na którym mruga światło;
przy jednym z dłuższych zgaśnięć obraz z kamer zmienia się w model pokoju, więc przejścia nie widać. Między scenami światło gaśnie i w tej ciemności pokój wraca do porządku.
Czasy poniżej są z biura; w salonie różnią się o kilka sekund.

| Czas | Scena |
|---|---|
| 0:00 | **Światło** nawala, około 0:16 kamery zmieniają się w model |
| 0:25 | **Pająki** wychodzą spod szaf, z drzwi, z sufitu i na blaty, jeden zjeżdża na nitce przed twarz |
| 1:00 | **Pożar** od iskry przy ścianie naprzeciwko: front ognia zwęgla ściany i meble, pokój wypełnia dym |
| 1:39 | **Potwór**: drzwi się otwierają, wchodzi kostucha i bierze zamach. Kosa tnie: głowa widza spada na podłogę, odbija się i nieruchomieje na boku; z podłogi widać pokój i kostuchę, która opuszcza kosę i podchodzi |
| 2:07 | **Topnienie**: ściany, sufit i meble spływają |
| 2:41 | **Olbrzym**: coraz bliższe kroki, palce przebijają sufit, zahaczają o jego brzeg i wyrywają płat, przez dziurę zagląda oko i znajduje widza. Potem ręka wchodzi przez dziurę: opada na mebel, aż go dotknie, obejmuje go palcami, unosi pod dziurę i ciska nim o ścianę, a ściana pęka; to, co ma wiele części (telewizor, regał), zgniata w pięści. Na koniec nakrywa widza dłonią od góry (palce schodzą po jego lewym boku, przód zostaje odsłonięty), wynosi go przez dziurę nad dach i trzyma przed okiem. Wokół jest już prawdziwe miasto: biuro stoi tam, gdzie naprawdę (piętro przy Brüssower Allee w Prenzlau), salon na ostatnim piętrze bloku na starówce Kołobrzegu. Potem olbrzym unosi widza wyżej i obraca dłoń najkrótszą drogą, o około 90° w lewo, tak że na wprost jest wieża kościoła Mariackiego (z biura 2,8 km, mała sylwetka na horyzoncie) albo bazyliki w Kołobrzegu (około 280 m). Po kilku sekundach zaciska palce i obraz gaśnie |
| 3:50 | **Nad miastem**: pokój przechyla się o 90°, meble spadają, ściana naprzeciwko otwiera się jak wrota, a 200 m niżej jest miasto: pod biurem stare miasto w Prenzlau, pod salonem starówka Kołobrzegu. Na koniec krzesło puszcza i widz spada: prawie 7 s lotu z oporem powietrza (do około 200 km/h), obraz gaśnie 3 m nad ziemią, bez uderzenia |
| 4:38 | **Ściany** zjeżdżają się aż do zgniecenia |
| 5:11 | **Młot**: nad sufitem coś skrzypi, po czym przez ścianę boczną wpada młot na wahadle (obuch ponad metr długości na 7-metrowym trzonku). Leci w poprzek pokoju i wypada drugą ścianą, trzonek pruje sufit. Pierwszy zamach zdejmuje ścianę naprzeciwko, każdy następny idzie bliżej widza i rozbija kolejne meble; siódmy trafia w niego i obraz gaśnie. Za wyrwami jest tylko czerń |
| 5:33 | **W ciemności** działa jedna mrugająca świetlówka. Gdy gaśnie, przez ułamek sekundy jest zupełnie czarno, a po każdym dłuższym zgaśnięciu (około pół sekundy) postać stoi już bliżej (najbliżej 1,6 m). Po ostatnim jest od razu na suficie z boku, poza polem widzenia. Z sufitu zaczyna kapać. Gdy na nią spojrzysz, po 2 s skacze, obraz gaśnie i wraca zwykły widok z kamer |

Jeśli widz w ogóle nie spojrzy na sufit, postać chichocze, a po 48 s i tak skacze. Scenę można wybrać na stronie, na tabliczce albo klawiszami 1–9 i 0 (dziesiąta scena); B lub Y przerywa.

**Uwaga:** migające światło (celowo najwyżej 3 mrugnięcia na sekundę), nagłe głośne dźwięki, coś skacze na twarz, pokój się przechyla. Ostrzeżenie jest na stronie i na tabliczce. W czasie przechyłu siatka ostrzegawcza jest wyłączona, więc trzeba siedzieć.

- `src/strach/scenariusz.js`: przebieg i czasy scen; `swiat.js`: światło, cienie, zwęglanie, topnienie i zaciskanie ścian (shader pokoju)
- `pajaki.js`, `ogien.js`, `kostucha.js`, `kosa.js`, `upior.js` (postać z ciemności, jej uśmiech, krople), `dzwieki.js`
- `olbrzym.js`: olbrzym jest cały – dłoń z palcami o trzech stawach, przedramię, łokieć, ramię, bark, tułów i głowa z okiem leżą nad dachem, więc ręka nie bierze się znikąd: zawsze wychodzi z barku i wchodzi do pokoju przez dziurę w suficie. Bryły są liczone w kodzie (bez tekstur, z bliska nie widać pikseli), a wielkość dobiera się do pokoju (w biurze dłoń jest o 3/4 większa niż w małym salonie). Głos olbrzyma to te same nagrania co reszta, odtwarzane dużo wolniej.
- `olbrzym_scena.js`: przebieg sceny i zderzenia ręki. Nadgarstek jedzie do celu po sprężynie, a przedramię zawsze przechodzi przez prześwit dziury. Dłoń ma 20 kul zderzeniowych: nie wejdzie w ścianę, podłogę, cały sufit ani w widza (jest odpychana), a mebel albo kawałek sufitu, którego dotknie, odrywa się i dalej leci już według fizyki. Przy chwytaniu dłoń opada do styku, a każdy palec zgina się, dopóki nie oprze się o mebel. Trzymany mebel jedzie z dłonią jako ciało prowadzone: rozpycha luźne rzeczy, przewraca stojące, nie da się nim wjechać w ścianę i trzyma się z dala od widza. Kierunek rzutu jest wybierany tak, żeby do ściany było daleko, a tor mijał widza; ściana pęka dopiero od uderzenia. W ciasnym pokoju, gdzie pod sufitem nie ma miejsca na uniesienie (choinka w salonie), mebel jest wleczony po podłodze. Mebel wybierany jest dopiero wtedy, gdy ręka po niego sięga, i tylko taki, który jeszcze stoi na swoim miejscu.
- `miasto.js`: miasto pod pokojem to silnik i dane makiet (`src/makieta`) w skali 1:1, tylko arkusz ze starym miastem i okolica, z mniejszą liczbą szczegółów. Doczytuje się w tle po starcie strony; gdyby się nie wczytało, za ścianą jest szyb z żarem (`przepasc.js`). W scenie z olbrzymem to samo miasto stoi poziomo wokół pokoju (`poziomo()`); dla biura doczytują się wtedy po cichu pozostałe trzy arkusze Prenzlau, a położenie i obrót pokoju pochodzą z `src/rakieta/biuro/miejsce.js`, tak jak w Rakiecie.
- `mlot.js`: młot na wahadle. Obuch jest bryłą w fizyce, więc luźny gruz odbija się od niego; to, czego dotknie obuch albo trzonek, odrywa się i leci dalej samo.
- Sceny mogą przenosić widza: `ustawRig()` w scenariuszu podaje, gdzie w pokoju leży przestrzeń widza (spadająca głowa, dłoń olbrzyma); w goglach to przesunięcie i obrót układu odniesienia, tak jak przy przechyle pokoju.
- Wygląd pokoju: meble i ściany rzucają cień od lampy (jedna mapa cieni wspólna z postaciami), z bliska dochodzi drobne ziarno, a ciemne gładkie rzeczy (ekrany, plastik) odbijają lampy. Kąty pokoju są lekko przyciemnione we wszystkich trybach (`src/pokoj.js`).
- Pokój przechyla się przez obrót układu odniesienia gogli (`pochyl` w `src/skan.js`) wokół głowy; w fizyce obraca się w tym czasie kierunek ciążenia.
- `narzedzia/strach/dzwieki.py` liczy wszystkie dźwięki oprócz głosu kostuchy

## Superbohater

`bohater.html`, w **Salonie** i w **Biurze**. Siedzisz w pokoju tak jak w pozostałych trybach. Po około 3,5 s coś unosi Cię z fotela, niesie do okna, ściana z oknem pęka na zewnątrz
i wylatujesz nad ulicę. Pokój stoi wtedy na ostatnim piętrze bloku na starówce Kołobrzegu (okno w elewacji, wieża bazyliki na wprost okna), jest wczesne popołudnie, a miasto ma skalę 1:1.
Biuro też startuje nad Kołobrzegiem, bo tak było w zamówieniu, chociaż naprawdę jest w Prenzlau.

**Lot.** W goglach spust niesie tam, gdzie wskazuje ręka (oba spusty naraz: ponad dwa razy szybciej, do około 95 m/s). Prawa gałka to lot tam, gdzie patrzysz, i ruch w bok, lewa obraca
i zmienia wysokość. Na komputerze: przeciąganie rozgląda, W/S lot w stronę spojrzenia, A/D obrót, Q/E w bok, Spacja/C góra i dół, Shift szybciej. Bez sterów bohater zawisa w miejscu.
Przez wysokie ściany nie da się przelecieć, na dachach i na ziemi można stanąć (wtedy chodzisz, a start to lot w górę), nad wodą zostaje się tuż nad powierzchnią.
Granice to 1,7 km od środka okolicy i 430 m wysokości. Gdy odlecisz ponad 28 m od pokoju, pokój znika i zostaje sam blok.

**Auto.** Po wylądowaniu A albo X (na komputerze F) przywołuje czerwone auto: staje na najbliższej jezdni w promieniu około 45 m, wzdłuż ulicy, a Ty od razu siedzisz za kierownicą
(krótkie mrugnięcie zakrywa przesiadkę). Jeśli w pobliżu nie ma jezdni, auto staje obok, o ile jest miejsce; inaczej tabliczka prosi o lądowanie na ulicy, placu albo trawniku.
Gaz to prawy spust albo prawa gałka do przodu, hamulec i cofanie to lewy spust albo gałka do tyłu, skręt to gałka w bok (komputer: W/S i A/D). Uchwyt (grip) albo wciśnięcie gałki
(komputer: V) przełącza widok z kabiny i zza auta. Auto nie przejedzie przez budynki, słupki, drzewa ani wodę; tam, gdzie sięga mapa chodzenia makiety, przeszkody pochodzą z niej,
więc da się jechać pod koronami drzew i przez bramy. A/X (F) jeszcze raz: wysiadasz i możesz lecieć dalej; auto zostaje i przyjedzie na następne wezwanie. B lub Y (Esc) kończy.

- Strona korzysta z silnika trybu strasznego (`src/strach/main.js` i `scenariusz.js` rozpoznają ją po `data-tryb="bohater"`): to samo dopasowanie pokoju do skanu, ten sam panel
  i to samo przenoszenie widza przez `ustawRig()`. Scena jest jedna i nie kończy się sama.
- `src/bohater/scena.js`: wylot przez okno (wybiera okno najbliżej widza, ale nie za plecami; bez okna leci przez ścianę naprzeciwko), lot z przeszkodami, wsiadanie i wysiadanie,
  tabliczka z podpowiedzią (w goglach wisi przed fotelem, na komputerze jest na dole ekranu).
- `src/bohater/auto.js`: bryła auta liczona w kodzie (nadwozie, kabina, fotele, kierownica, koła) i prosta fizyka jazdy: gaz, hamulec, skręt malejący z prędkością, pochylenia od gruntu.
- `src/strach/miasto.js`: `poziomo()` potrafi ustawić pokój oknem w elewacji bloku; dla tej strony doczytują się wszystkie arkusze Kołobrzegu i mapa ulic (`src/makieta/ulice.js`),
  a zakres głębi zaczyna się od 12 cm, żeby dało się stać przy ścianie i siedzieć w aucie.
- Czego nie ma: przechodniów i ruchu ulicznego (są w makiecie Kołobrzegu), dźwięku silnika z prawdziwego zdarzenia (jest szum wiatru i niski pomruk) oraz widocznej postaci bohatera.

## Gość

`gosc.html`: jesteś w swoim pokoju, a model pokoju jest niewidoczny (albo ledwo widoczny, do wyboru w menu). Ktoś puka, wchodzi drzwiami, zamyka je za sobą, wita się,
siada na kanapie i rozmawia z Tobą głosem. Model dalej działa w tle: meble zasłaniają gościa, jego cień pada na prawdziwą podłogę i ściany, a gość chodzi tylko tam, gdzie jest wolne miejsce.

- Gość siada tak, żeby Cię widzieć i nie zająć Twojego miejsca. Możesz też wskazać podłogę albo siedzisko i nacisnąć spust (na komputerze: kliknąć).
- Umie usiąść, wstać, podejść do Ciebie albo do rzeczy w pokoju, rozejrzeć się, pokazać coś ręką, pomachać i wyjść. Wystarczy o to poprosić albo użyć przycisków.
- Przed zaproszeniem wybierasz osobę i drzwi. Wybrane drzwi na chwilę się otwierają, żeby było widać, które to.
- W goglach B lub Y otwiera menu, A lub X wycisza mikrofon. Gdy choinki już nie ma w pokoju, wyłącz ją w menu **Obraz**, bo inaczej niewidoczna choinka będzie zasłaniać gościa.
- Tryb działa też z pokojem ze skanera.

Kod: `src/gosc/gosc.js` (wizyta, chodzenie, polecenia), `miejsca.js` (gdzie da się usiąść i dojść), `drzwi.js` (skrzydło i korytarz), `dzwieki.js` (pukanie, klamka, kroki).

## Rozmowy głosem (Gemini)

Rozmowy w „Gościu” i w Kołobrzegu idą prosto z przeglądarki do Gemini Live API Google, z Twoim własnym kluczem.

1. Utwórz klucz na stronie [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Na stronie trybu naciśnij **Rozmowy głosem** i wklej klucz. Zrób to w tej przeglądarce, w której będziesz rozmawiać, czyli do rozmów w goglach w przeglądarce gogli.
3. Zgódź się na mikrofon, gdy przeglądarka zapyta.

Klucz zostaje w pamięci tej przeglądarki i jest wysyłany tylko do Google. Nie ma go w kodzie strony i nie wpisuj go tam, bo repozytorium jest publiczne.
Google dostaje Twój głos, to, co napiszesz, i opis miejsca: w Kołobrzegu okolicę, w „Gościu” listę mebli z modelu pokoju. Obraz z kamer nie jest wysyłany.
Kod: `src/rozmowa/` (`gemini.js` połączenie, `dzwiek.js` mikrofon i głos, `rozmowa.js` napisy, usta i gesty, `klucz.js` okno klucza, `osoby.js` imiona i głosy).

## Skaner pokoju

`skaner.html` (w menu **Pokój → Nowy pokój**): robi z pokoju model do „Magicznego pokoju” i „Gościa”. Działa w całości w przeglądarce gogli, nic nie jest wysyłane.
Skaner prosi gogle o układ `unbounded`, który w przeglądarce Questa zdejmuje granicę (także strefę stacjonarną), żeby przy zdjęciach dało się chodzić po całym pokoju.
Jeśli przeglądarka go nie da, tabliczka podpowiada, żeby w goglach ustawić granicę na cały pokój.

1. **Skan**: gogle podają ściany, drzwi, okna i bryły mebli. Można poprawić stary skan albo zrobić nowy.
2. **Zdjęcia**: chodzisz powoli po pokoju, a kamera gogli robi zdjęcia sama, gdy widzi coś nowego i głowa jest spokojna. Spust robi zdjęcie ręcznie.
   Przy każdym zapisuje się położenie i kierunek kamery. Pomarańczowe kropki pokazują, czego jeszcze nie ma na zdjęciach. Dobrze mieć co najmniej 25 zdjęć.
3. **Kalibracja**: strona sama liczy kąt widzenia i przesunięcie kamery ze zgodności zdjęć na skanie.
4. **Model automatyczny**: bryły ze skanu z teksturami ze zdjęć. Powstaje od razu w goglach. Jest prostszy niż salon: mebel to kształt ze skanu, a nie osobno wymodelowany przedmiot.
5. **Paczka dla AI** (ZIP): skan, zdjęcia z położeniami, rendery skanu z tych samych miejsc, rzuty z wymiarami i opis zadania.
   Agent robi z niej dokładny model (tak powstał `assets/salon_na_skan.glb`), a gotowy plik GLB wczytuje się przyciskiem **Wczytaj model (GLB)** na stronie tego samego pokoju. Zastępuje on wtedy prosty model.

Zdjęcia wymagają zgody na kamery i nowej przeglądarki Quest. Dinozaury i rakieta działają tylko w Salonie i w Biurze, bo ich sceny są ułożone pod te pokoje.
Mechanizmy skanu pochodzą z `room-scanner` i `hause-scanner`. Kod jest w `src/skaner/`.

## Przejścia w goglach

Na tabliczce każdego trybu są przyciski *Mój pokój* / *Przejdź do VR* i *Menu*, takie samo jak na stronie głównej: makieta albo pokój, potem miasto albo pokój i animacja (`src/przejscia.js`, `src/tryby.js`). Gdy gogle potrafią pokazać pokój,
obie wersje działają w jednej sesji. Przy zmianie strony przeglądarka może przenieść sesję sama, a jeśli tego nie zrobi, wystarczy jedno naciśnięcie.
W *moim pokoju* model pokoju jest prawie przezroczysty aż do pierwszego uderzenia albo zapłonu rakiety.

## Bezpieczeństwo

Model zasłania prawdziwy pokój. Meble i ściany **nadal stoją**, nawet gdy w goglach już ich nie ma.
Stój albo siedź i nie chodź podczas animacji. Gdy zbliżysz głowę lub rękę do prawdziwej ściany, po wybiciu dziury
pojawia się na niej siatka ostrzegawcza. Siatka obejmuje ściany i obrysy większych mebli, ale nie drobiazgi.

## Co jest gdzie

- `src/scenariusz.js`: przebieg animacji, tu zmienia się kolejność i czasy
- `src/dino.js`, `trex.js`, `diplodok.js`: chód, oddech, spojrzenia, ryk, gryzienie, ogon (liczone na żywo)
- `src/drgania.js`: meble, gruz i pokój drżące od kroków, miękkie cienie pod stopami
- `src/skora.js`: cieniowanie skóry, oczu i zębów (odbicia dżungli, światło otoczenia, prześwitywanie, tanie miękkie cienie)
- `src/pokoj.js`: podział pokoju na kawałki i fizyka rozpadu
- `src/skan.js`: dopasowanie modelu do skanu z gogli
- `src/dzungla.js`, `pyl.js`, `dzwieki.js`, `straz.js`, `panel.js`, `main.js`: dżungla, kurz, dźwięk, siatka ostrzegawcza, panel, start
- `narzedzia/`: skrypty Pythona, którymi powstały modele dinozaurów i roślin (`wypiecz.py`, `rosliny.py`), `dzwieki.mjs`, który liczy kroki, gruz i głos diplodoka, oraz `ryki.py`, który z trzech nagrań składa głosy tyranozaura (`assets/dzwieki`)

## Poligon: mała plansza do prób

`poligon.html` (w grze: `gra.html` → Poligon) to ta sama gra co w makietach, ale na wymyślonej planszy 240 × 240 m: jedna ulica z kamienicami, pętla dla aut, lądowisko, plac dla auta z pachołkami i tor z krawężnikami, schodami i pochylniami. Postać staje od razu na ulicy.

**Panel „Próby”** (na komputerze otwarty, na telefonie pod przyciskiem) porównuje w tym samym miejscu nowe z dotychczasowym i ma: klatki na sekundę, bezwładność, szybkość biegu, zwolnione tempo, upadki i wstawanie, wybuchy („Przede mną”, „Najbliższe auto”), poziom pościgu policji, cztery stałe pory dnia (rano, południe, wieczór, noc) i przenoszenie w wybrane miejsca. Ustawienia zostają w pamięci przeglądarki (`poligon-ust`).

**Ruch z nagrań** (`src/ludzie/nagrania.js`): ok. 6 minut nagrań prawdziwych ludzi w `assets/ludzie/ruch.bin.gz` (1,9 MB). Kilka razy na sekundę wybierana jest klatka, która najlepiej pasuje do ułożenia nóg i do tego, dokąd postać ma iść, a różnica między klatkami wygasza się sama. Stojąca stopa jest przytrzymana w miejscu i dopasowana do schodów i krawężników. Działa dla gracza i przechodniów; także w nowej wersji Kołobrzegu i Prenzlau (`NAG.wl`). Bieg to zapętlone cykle wyprostowanych biegaczy, a ciosy nakładają się na biegnące nogi (`bojka.js`).

**Upadki na prawach fizyki** (`src/ludzie/bezwlad.js`): ciało to 17 punktów połączonych więzami. Trafienie popycha dokładnie to miejsce, w które uderzył pocisk, więc każdy upadek jest inny: człowiek zatacza się, podpiera i wiotczeje, a potem wstaje nagraniem pasującym do tego, jak leży.

**Gracz i auta** (`odAuta` w `src/makieta/main.js`, `przegapi` w `miasto.js`): każde auto, także jadące, przesunięte i wrak, jest dla gracza bryłą nie do przejścia. Jadące go potrąca, a kierowca hamuje dopiero po czasie reakcji: w Zwiedzaniu 0,15 s, w Rozwałce 0,4 s i co trzeci w ogóle nie patrzy na drogę. Działa też w makietach miast.

**Broń w rękach** (`src/ludzie/chwyt.js`): obie dłonie sięgają do chwytów broni i zaginają palce; w biegu broń idzie w poprzek klatki, a po strzale na chwilę wraca do oka.

**Wybuchy** (`src/bron/efekty.js`): ogień i dym liczone w shaderze, fala, iskry z dymnym śladem i światło ognia na ulicy. Działają też w makietach miast.

**Auta** (`src/makieta/auta_modele.js`, `auta_mat.js`): kompakt, sedan, kombi, SUV i furgon z jednego generatora, z wnętrzem, kierowcą, przezroczystymi szybami, reflektorami i felgami. Do ok. 18 m od gracza rysuje się wersja dokładna (ok. 15 tys. trójkątów), dalej prosta (ok. 4 tys.). Wgniecenia zdzierają lakier, a po wybuchu zostaje wypalony wrak bez szyb. Ma je też nowa wersja Kołobrzegu i Prenzlau. Marki i tablice są zmyślone.

**Dokładna ulica** (`src/makieta/ulica.js`): kamienice mają prawdziwe wnęki okien, gzymsy, balkony i witryny, a za szybami widać pokoje i sklepy liczone w shaderze. Światło nieba, latarni i odbić słońca od ścian policzył wcześniej Blender dla każdego wierzchołka o sześciu godzinach; gra miesza dwie najbliższe, a na bieżąco liczy tylko samo słońce, cienie i połysk. Przełącznik „Obraz ulicy” wraca do dotychczasowych brył. Drobne części dalszych domów się nie rysują.

Dane: `narzedzia/poligon/ruch.py` (nagrania BVH → baza), `uklad.py` (układ planszy), `plansza.py` (dane gry w `assets/poligon/`), a dla ulicy kolejno `fasady.py` (kształty) → `swiatlo.py` (światło w Blenderze, kilkanaście minut) → `pakuj.py` (`ulica.bin.gz`) i osobno `tekstury.py` (faktury `ulica_*.webp`, liczone, bez zdjęć). Po każdej zmianie kształtów trzeba policzyć światło od nowa.

**Miejsca odtworzone według zdjęć** (`narzedzia/kolobrzeg/`). Te budynki mają własne modele zamiast domów z generatora:
- `gmachy.mjs`: poczta przy Armii Krajowej 1, komenda policji przy Kilińskiego 20, szkoła podstawowa nr 3 z salą gimnastyczną (Łopuskiego), hotel New Skanpol (Dworcowa 10);
- `dworzec.mjs`: dworzec kolejowy z wieżą zegarową i drewnianym szczytem, zadaszenia peronów z tablicami i zegarami;
- `port.mjs`: dwa elewatory zbożowe w porcie handlowym, biura portu, hale, silosy i plac przeładunkowy;
- `marina.mjs`: Marina Solna (budynek pod łukowym dachem, taras, biuro portowe, pawilon sanitarny), Reduta Bagienna i Reduta Solna ze schronem w wale;
- `elektrownia.mjs`: dawna Elektrownia Miejska przy Łopuskiego z halą maszyn i kominem oraz wieża ciśnień;
- `gierczak.mjs`: kamienice po obu stronach ul. Gierczak, dom Schlieffenów oraz sam deptak: bordowy pas z łukiem przy Mariackiej, kamienne donice, ławki, stoliki;
- `muzeum.mjs`: Muzeum Oręża Polskiego z zadaszonym wejściem i placem ze sprzętem (uproszczone modele, ustawione według zdjęć z drona);
- `deptak.mjs`: deptak na wprost mola: Galeria Molo z wejściem, tarasem i pylonem, plac przed molem, kramy z pamiątkami, jasne płyty.

Obrysy pochodzą z mapy, a wysokości i podziały ścian są zmierzone na zdjęciach, więc są przybliżone. Ściany od podwórek i strony, których zdjęcia nie pokazują, są dobrane na oko. Szyldy sklepów są w większości zmyślone.

## Gra na innym hostingu

`python3 narzedzia/paczka.py <katalog>` składa samą grę z miastami w `gra.zip`: tylko potrzebne pliki, bez pokoi, README i narzędzi. `python3 narzedzia/paczka.py <katalog> kolobrzeg` robi `kolobrzeg.zip` z samym Kołobrzegiem (ok. 41 MB), a z `makieta` samo Prenzlau. Paczkę można wrzucić na dowolny hosting zwykłych plików z HTTPS (gogle go wymagają).

## Pochodzenie

- Model pokoju `assets/salon_na_skan.glb` pochodzi z repozytorium `vr-brainstorm` (tryb Kostucha, „Twój pokój”), a sposób
  dopasowania do skanu z `vr-brainstorm` i `room-scanner`.
- Model `assets/biuro_na_skan.glb` powstał ze skanu i zdjęć zrobionych skanerem z tej strony. Samych zdjęć nie ma w repozytorium.
- Rakieta z biura: budynki, teren i zdjęcia lotnicze Prenzlau © GeoBasis-DE/LGB, dl-de/by-2-0, dane przetworzone; okolica i Uckermark: Contains modified Copernicus Sentinel data 2024;
  dalszy teren: Copernicus DEM GLO-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.
- Dinozaury i dżungla powstały w tym repozytorium. Głosy tyranozaura są złożone z nagrań z Freesound: CaveboyTup „T-Rex calls” (529462), CGEffex „dinosaur loud roar2” (89550)
  i bolkmar „tyrannosaurus-rex-fight-roar-02” (607940); według właściciela repozytorium wszystkie są na licencji ogólnodostępnej, szczegóły są na stronie każdego nagrania. Pozostałe dźwięki dinozaurów są policzone.
- Tryb straszny: modele kostuchy i upiora (`assets/strach`), kosa, ruchy kostuchy i jej głos pochodzą z `vr-brainstorm`; uśmiech, pozy, pająki, ogień, olbrzym, przepaść i pozostałe dźwięki powstały tutaj; miasto pod pokojem to dane makiet Prenzlau i Kołobrzegu (źródła niżej i w ich rozdziałach).
- Tryb Rozwałka w makietach: modele broni oraz ruchy i decyzje w bójkach pochodzą z `vr-brainstorm` (`src/trench`, `src/arena`).
- Mars w trybie rakiety: mapa z sond Viking (NASA/JPL/USGS) i wysokości MOLA (NASA/USGS), przez `vr-cosmos`.
- Zdjęcia, według których powstały budynki w Kołobrzegu (Gierczak, Mickiewicza, Dworcowa, Armii Krajowej, Kilińskiego, Łopuskiego, dworzec, port, Marina Solna, reduty, wieża ciśnień): Wikimedia Commons, kategorie ulic i budynków Kołobrzegu, oraz [Zabytki Kołobrzegu](https://zabytki.kolobrzeg.eu/). Były tylko wzorem do oglądania, w repozytorium ich nie ma.
- Kształt jezior wokół Prenzlau: Overture Maps (ODbL), © OpenStreetMap contributors.
- Tryb rakiety: Ziemia, okolice Kołobrzegu i kosmos pochodzą z `vr-cosmos`, miasto z `vr-brainstorm` (tryb Godzilla).
  Chmury nad Europą i Atlantykiem: VIIRS / Suomi NPP (NOAA, 20 IV 2023, 375 m, wysokości z temperatury wierzchołków);
  wybrzeże od Kołobrzegu po Rugię: Contains modified Copernicus Sentinel data 2024 (17 V 2024), kroki w `narzedzia/ziemia/`;
  Dane: © OpenStreetMap contributors i Overture Maps (ODbL); Contains modified Copernicus Sentinel data 2025;
  © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium;
  NASA; Solar System Scope (CC BY 4.0).
- Rakieta i stanowisko startowe pochodzą z `vr-cosmos` (tryb Rakieta). Głos odliczania: model Kokoro-82M (Apache 2.0),
  zmieniony na brzmienie radiowe. Muzyka i pozostałe dźwięki rakiety powstały w tym repozytorium.
- Ludzie w Kołobrzegu i „Gościu”: zbudowani skryptami `narzedzia/ludzie/` z zasobów MakeHuman (ciała, ubrania i włosy na licencji CC0); szkielet, chód, siadanie i gesty liczy `src/ludzie/cialo.js`.
- Biblioteki: three.js (MIT) i Rapier (Apache 2.0), licencje w `vendor/`.
- Ruch postaci w nowej wersji gry i na Poligonie, także skoki, wspinanie i lądowania (`assets/ludzie/ruch.bin.gz`; pływanie, skok na głowę, spadanie i spadochron ułożone w `narzedzia/poligon/skoki.py`): CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, wersja BVH Bruce'a Hahne'a, bez dodatkowych ograniczeń. „The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.” Dane wolno używać w projektach badawczych i komercyjnych.
- Pomysł na bezwładne ciało i wartości mas (`src/ludzie/bezwlad.js`): `src/character/upadek.js` z repozytorium vr-brainstorm.
