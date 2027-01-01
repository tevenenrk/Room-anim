# Animacje w pokoju

Animacje VR i „mój pokój” na gogle Quest (WebXR), do obejrzenia też na komputerze i telefonie.

Wszystko jest po polsku i po angielsku: przycisk *English* / *Polski* na stronie albo `?lang=en` w adresie. Wybór zostaje zapamiętany.
Everything is available in English: use the *English* button or add `?lang=en` to the address.

## Menu

`index.html` to lista pokoi (`src/menu.js`, układ i nazwy w `src/tryby.js`), a po wybraniu pokoju lista jego animacji:

- **Salon** jest wbudowany i ma wszystkie animacje: Dinozaury (`dinozaury.html`), Rakieta (`rakieta.html`), Magiczny pokój (`magia.html`), Gość (`gosc.html`), Tryb straszny (`strach.html`).
- **Biuro** też jest wbudowane i ma te same animacje. W Rakiecie widz siedzi obok flipcharta, a w pozostałych trybach widz siedzi tyłem do lodówki (`src/widz.js`).
- **Własny pokój** ma Magiczny pokój i Gościa. Dinozaury, rakieta i tryb straszny są ułożone pod Salon i Biuro.
- **Nowy pokój** otwiera przygotowanie (`skaner.html`): skan i zdjęcia, paczka dla AI, model. Pokój bez modelu wraca z listy w to samo miejsce.

Pokoje są zapisane tylko w przeglądarce, w której powstały. To samo menu jest na tabliczce w goglach pod przyciskiem *Menu*.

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

Ta sama strona `rakieta.html`, gdy w menu wybrane jest Biuro (albo z dopiskiem `?pokoj=biuro`). Usiądź na krześle obok flipcharta, twarzą do drzwi.
Przebieg i miejsce startu są takie same jak w rakiecie z Salonu: platforma na morzu przed Kołobrzegiem. Od 0:12 pada ściana z drzwiami, potem część sufitu, boczne ściany i podłoga przed widzem, a przez okna widać morze już przed startem.

- `src/rakieta/salon.js` i `src/rakieta/biuro.js`: wszystko, czym różnią się oba starty (miejsce widza, ekran, plan rozpadu, teksty)
- Rozpad pokoju nagrywa `node narzedzia/nagraj_rozpad.mjs biuro`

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
| 2:41 | **Olbrzym**: coraz bliższe kroki, palce przebijają sufit, zahaczają o jego brzeg i wyrywają płat, przez dziurę zagląda oko i znajduje widza. Potem ręka wchodzi przez dziurę: opada na mebel, aż go dotknie, obejmuje go palcami, unosi pod dziurę i ciska nim o ścianę, a ściana pęka; to, co ma wiele części (telewizor, regał), zgniata w pięści. Na koniec nakrywa widza dłonią od góry (palce schodzą po jego lewym boku, przód zostaje odsłonięty), wynosi go przez dziurę nad dach i trzyma przed okiem. Wokół jest tylko noc: księżyc i morze mgły. Olbrzym odwraca go od siebie w stronę księżyca, po czym zaciska palce i obraz gaśnie |
| 3:50 | **Nad przepaścią**: pokój przechyla się o 90°, meble spadają, ściana naprzeciwko otwiera się jak wrota, a za nią jest skalny szyb z żarem na dnie. Na koniec krzesło puszcza i widz spada, a obraz gaśnie przed dnem, bez uderzenia |
| 4:38 | **Ściany** zjeżdżają się aż do zgniecenia |
| 5:11 | **Młot**: nad sufitem coś skrzypi, po czym przez ścianę boczną wpada młot na wahadle (obuch ponad metr długości na 7-metrowym trzonku). Leci w poprzek pokoju i wypada drugą ścianą, trzonek pruje sufit. Pierwszy zamach zdejmuje ścianę naprzeciwko, każdy następny idzie bliżej widza i rozbija kolejne meble; siódmy trafia w niego i obraz gaśnie. Za wyrwami jest tylko czerń |
| 5:33 | **W ciemności** działa jedna mrugająca świetlówka. Gdy gaśnie, przez ułamek sekundy jest zupełnie czarno, a po każdym dłuższym zgaśnięciu (około pół sekundy) postać stoi już bliżej (najbliżej 1,6 m). Po ostatnim jest od razu na suficie z boku, poza polem widzenia. Z sufitu zaczyna kapać. Gdy na nią spojrzysz, po 2 s skacze, obraz gaśnie i wraca zwykły widok z kamer |

Jeśli widz w ogóle nie spojrzy na sufit, postać chichocze, a po 48 s i tak skacze. Scenę można wybrać na stronie, na tabliczce albo klawiszami 1–9 i 0 (dziesiąta scena); B lub Y przerywa.

**Uwaga:** migające światło (celowo najwyżej 3 mrugnięcia na sekundę), nagłe głośne dźwięki, coś skacze na twarz, pokój się przechyla. Ostrzeżenie jest na stronie i na tabliczce. W czasie przechyłu siatka ostrzegawcza jest wyłączona, więc trzeba siedzieć.

- `src/strach/scenariusz.js`: przebieg i czasy scen; `swiat.js`: światło, cienie, zwęglanie, topnienie i zaciskanie ścian (shader pokoju)
- `pajaki.js`, `ogien.js`, `kostucha.js`, `kosa.js`, `upior.js` (postać z ciemności, jej uśmiech, krople), `dzwieki.js`
- `olbrzym.js`: olbrzym jest cały – dłoń z palcami o trzech stawach, przedramię, łokieć, ramię, bark, tułów i głowa z okiem leżą nad dachem, więc ręka nie bierze się znikąd: zawsze wychodzi z barku i wchodzi do pokoju przez dziurę w suficie. Bryły są liczone w kodzie (bez tekstur, z bliska nie widać pikseli), a wielkość dobiera się do pokoju (w biurze dłoń jest o 3/4 większa niż w małym salonie). Głos olbrzyma to te same nagrania co reszta, odtwarzane dużo wolniej.
- `olbrzym_scena.js`: przebieg sceny i zderzenia ręki. Nadgarstek jedzie do celu po sprężynie, a przedramię zawsze przechodzi przez prześwit dziury. Dłoń ma 20 kul zderzeniowych: nie wejdzie w ścianę, podłogę, cały sufit ani w widza (jest odpychana), a mebel albo kawałek sufitu, którego dotknie, odrywa się i dalej leci już według fizyki. Przy chwytaniu dłoń opada do styku, a każdy palec zgina się, dopóki nie oprze się o mebel. Trzymany mebel jedzie z dłonią jako ciało prowadzone: rozpycha luźne rzeczy, przewraca stojące, nie da się nim wjechać w ścianę i trzyma się z dala od widza. Kierunek rzutu jest wybierany tak, żeby do ściany było daleko, a tor mijał widza; ściana pęka dopiero od uderzenia. W ciasnym pokoju, gdzie pod sufitem nie ma miejsca na uniesienie (choinka w salonie), mebel jest wleczony po podłodze. Mebel wybierany jest dopiero wtedy, gdy ręka po niego sięga, i tylko taki, który jeszcze stoi na swoim miejscu.
- `przepasc.js`: szyb z żarem za otwartą ścianą; `nieboNoca()` w `olbrzym.js`: nocne niebo nad dziurą w suficie, księżyc i morze mgły
- `mlot.js`: młot na wahadle. Obuch jest bryłą w fizyce, więc luźny gruz odbija się od niego; to, czego dotknie obuch albo trzonek, odrywa się i leci dalej samo.
- Sceny mogą przenosić widza: `ustawRig()` w scenariuszu podaje, gdzie w pokoju leży przestrzeń widza (spadająca głowa, dłoń olbrzyma); w goglach to przesunięcie i obrót układu odniesienia, tak jak przy przechyle pokoju.
- Wygląd pokoju: meble i ściany rzucają cień od lampy (jedna mapa cieni wspólna z postaciami), z bliska dochodzi drobne ziarno, a ciemne gładkie rzeczy (ekrany, plastik) odbijają lampy. Kąty pokoju są lekko przyciemnione we wszystkich trybach (`src/pokoj.js`).
- Pokój przechyla się przez obrót układu odniesienia gogli (`pochyl` w `src/skan.js`) wokół głowy; w fizyce obraca się w tym czasie kierunek ciążenia.
- `narzedzia/strach/dzwieki.py` liczy wszystkie dźwięki oprócz głosu kostuchy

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

Rozmowy w „Gościu” idą prosto z przeglądarki do Gemini Live API Google, z Twoim własnym kluczem.

1. Utwórz klucz na stronie [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Na stronie trybu naciśnij **Rozmowy głosem** i wklej klucz. Zrób to w tej przeglądarce, w której będziesz rozmawiać, czyli do rozmów w goglach w przeglądarce gogli.
3. Zgódź się na mikrofon, gdy przeglądarka zapyta.

Klucz zostaje w pamięci tej przeglądarki i jest wysyłany tylko do Google. Nie ma go w kodzie strony i nie wpisuj go tam, bo plik strony może pobrać każdy, kto ją otworzy.
Google dostaje Twój głos, to, co napiszesz, i listę mebli z modelu pokoju. Obraz z kamer nie jest wysyłany.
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

Na tabliczce każdego trybu są przyciski *Mój pokój* / *Przejdź do VR* i *Menu*, takie samo jak na stronie głównej: pokój, potem animacja (`src/przejscia.js`, `src/tryby.js`). Gdy gogle potrafią pokazać pokój,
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

## Pochodzenie

- Model pokoju `assets/salon_na_skan.glb` pochodzi z repozytorium `vr-brainstorm` (tryb Kostucha, „Twój pokój”), a sposób
  dopasowania do skanu z `vr-brainstorm` i `room-scanner`.
- Model `assets/biuro_na_skan.glb` powstał ze skanu i zdjęć zrobionych skanerem z tej strony. Samych zdjęć nie ma w repozytorium.
- Dinozaury i dżungla powstały w tym repozytorium. Głosy tyranozaura są złożone z nagrań z Freesound: CaveboyTup „T-Rex calls” (529462), CGEffex „dinosaur loud roar2” (89550)
  i bolkmar „tyrannosaurus-rex-fight-roar-02” (607940); według właściciela repozytorium wszystkie są na licencji ogólnodostępnej, szczegóły są na stronie każdego nagrania. Pozostałe dźwięki dinozaurów są policzone.
- Tryb straszny: modele kostuchy i upiora (`assets/strach`), kosa, ruchy kostuchy i jej głos pochodzą z `vr-brainstorm`; uśmiech, pozy, pająki, ogień, olbrzym, przepaść i pozostałe dźwięki powstały tutaj.
- Mars w trybie rakiety: mapa z sond Viking (NASA/JPL/USGS) i wysokości MOLA (NASA/USGS), przez `vr-cosmos`.
- Tryb rakiety: Ziemia, okolice Kołobrzegu i kosmos pochodzą z `vr-cosmos`, miasto z `vr-brainstorm` (tryb Godzilla).
  Chmury nad Europą i Atlantykiem: VIIRS / Suomi NPP (NOAA, 20 IV 2023, 375 m, wysokości z temperatury wierzchołków);
  wybrzeże od Kołobrzegu po Rugię: Contains modified Copernicus Sentinel data 2024 (17 V 2024), kroki w `narzedzia/ziemia/`;
  Dane: © OpenStreetMap contributors i Overture Maps (ODbL); Contains modified Copernicus Sentinel data 2025;
  © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium;
  NASA; Solar System Scope (CC BY 4.0).
- Rakieta i stanowisko startowe pochodzą z `vr-cosmos` (tryb Rakieta). Głos odliczania: model Kokoro-82M (Apache 2.0),
  zmieniony na brzmienie radiowe. Muzyka i pozostałe dźwięki rakiety powstały w tym repozytorium.
- Ludzie w „Gościu”: zbudowani skryptami `narzedzia/ludzie/` z zasobów MakeHuman (ciała, ubrania i włosy na licencji CC0); szkielet, chód, siadanie i gesty liczy `src/ludzie/cialo.js`.
- Biblioteki: three.js (MIT) i Rapier (Apache 2.0), licencje w `vendor/`.
