// Lista dźwięków „Trybu strasznego”: które pliki wczytać i skąd. Prawie wszystkie policzył narzedzia/strach/dzwieki.py, kilka jest wspólnych z rakietą.
const S = './assets/strach/dzwieki/', R = './assets/rakieta/dzwieki/';
export const PLIKI = { ...Object.fromEntries(['brum', 'dron', 'trzask1', 'trzask2', 'trzask3', 'zaplon', 'zgas', 'nozki', 'szmer1', 'szmer2', 'szmer3', 'syk', 'ogien', 'ogien2', 'buch', 'skrzyp', 'oddech', 'krok_k1', 'krok_k2', 'szur', 'swist', 'znika', 'juz_czas', 'its_time', 'mlask', 'kap1', 'kap2', 'kap3', 'jek', 'zgrzyt', 'huk', 'wrota', 'wiatr', 'pekniecie', 'spadek', 'kamien', 'serce', 'zgniot', 'krok_u1', 'krok_u2', 'rzezi', 'szept1', 'szepty', 'chichot', 'smyk', 'wrzask'].map((n) => [n, S])), gruz: R, drewno: R };
export const MUZYKA = [];
