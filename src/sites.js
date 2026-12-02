// Konfigurace sledovaných webů.
//
// Místo křehkých CSS selektorů (které se rozbijí s každým redesignem) poznáváme
// články podle tvaru jejich URL. Ten se mění mnohem méně často než HTML šablona.
// Pořadí odkazů v dokumentu pak odpovídá důležitosti na titulní straně.

/**
 * @typedef {Object} Site
 * @property {string} id          krátký klíč, použije se v názvech souborů
 * @property {string} name        zobrazovaný název
 * @property {string} url         titulní strana
 * @property {RegExp} article     odpovídá absolutní URL článku
 * @property {RegExp} [exclude]   URL, které článek nejsou, i když vypadají podobně
 * @property {string} [scope]     CSS selektor hlavního obsahu (zbytek stránky se ignoruje)
 * @property {boolean} [titleAttr] titulek brát přednostně z atributu title/aria-label odkazu
 *                                (web v odkazu míchá titulek s rubrikou nebo štítkem)
 * @property {string} [strip]     CSS selektor prvků, které se před zpracováním odstraní
 *                                (např. štítky „Video“, „Živě“ přilepené k titulku)
 * @property {string} [feed]      RSS kanál jako náhrada, když titulní stranu nejde stáhnout.
 * @property {boolean} [feedOnly]  titulní stranu vůbec nezkoušet a brát rovnou RSS
 *                                (web stahování titulní strany z GitHubu blokuje)
 *                                Pořadí je pak podle času vydání, ne podle důležitosti.
 * @property {string} color       barva sloupce ve frontendu
 */

/** @type {Site[]} */
export const SITES = [
  {
    id: "idnes",
    name: "iDNES.cz",
    url: "https://www.idnes.cz/",
    // https://www.idnes.cz/zpravy/domaci/nazev-clanku.A261121_093512_domaci_abc
    article: /^https?:\/\/([a-z0-9-]+\.)*idnes\.cz\/.*\.A\d{6}_\d{6}_[a-z0-9_-]+/i,
    exclude: /\/(foto|video|diskuse)(\/|$)|[?&]tema=/i,
    color: "#ef4b3f",
  },
  {
    id: "novinky",
    name: "Novinky.cz",
    url: "https://www.novinky.cz/",
    // https://www.novinky.cz/clanek/domaci-nazev-clanku-40501234
    article: /^https?:\/\/(www\.)?novinky\.cz\/clanek\/[a-z0-9-]+-\d{6,}\/?$/i,
    color: "#b8121f",
  },
  {
    id: "hn",
    name: "Hospodářské noviny",
    url: "https://hn.cz/",
    // https://domaci.hn.cz/c1-67543210-nazev-clanku, https://archiv.hn.cz/c1-...
    article: /^https?:\/\/([a-z0-9-]+\.)*(hn|ihned)\.cz\/c1-\d{6,}-[a-z0-9-]+/i,
    color: "#1f4e9c",
  },
  {
    id: "seznamzpravy",
    name: "Seznam Zprávy",
    url: "https://www.seznamzpravy.cz/",
    // https://www.seznamzpravy.cz/clanek/domaci-politika-nazev-clanku-271234
    article: /^https?:\/\/(www\.)?seznamzpravy\.cz\/clanek\/[a-z0-9-]+-\d{5,}\/?$/i,
    // Menu (např. „Mapa ortopedů“) a proužek doporučených článků jsou v HTML před hlavním
    // článkem (ogm-top-story), takže by se tvářily jako nejdůležitější.
    strip: '[class*="ribbon"], [data-dot="ogm-horizontal-timeline"]',
    color: "#e8710a",
  },
  {
    id: "denikn",
    name: "Deník N",
    url: "https://denikn.cz/",
    // https://denikn.cz/1612345/nazev-clanku/
    article: /^https?:\/\/(www\.)?denikn\.cz\/\d{5,}\/[a-z0-9-]+\/?$/i,
    exclude: /denikn\.cz\/(minuta|autor|tag|cast)\//i,
    color: "#6b6f76",
  },
  {
    id: "aktualne",
    name: "Aktuálně.cz",
    url: "https://www.aktualne.cz/",
    // https://zpravy.aktualne.cz/domaci/nazev-clanku/r~0123456789abcdef0123456789abcdef/
    // (l~… jsou online reportáže, ty bývají hlavním článkem taky)
    article: /^https?:\/\/([a-z0-9-]+\.)*aktualne\.cz\/.*\/[rl]~[0-9a-f]{20,}\/?$/i,
    color: "#2b95e0",
  },
  {
    id: "blesk",
    name: "Blesk.cz",
    url: "https://www.blesk.cz/",
    // https://www.blesk.cz/clanek/zpravy-politika/853207/nazev-clanku.html
    article: /^https?:\/\/(www\.)?blesk\.cz\/clanek\/[a-z0-9-]+\/\d{5,}\/[a-z0-9-]+\.html$/i,
    // rubrika Rádce nese placené (native) články
    exclude: /blesk\.cz\/clanek\/radce\//i,
    titleAttr: true,
    color: "#f5c400",
  },
  {
    id: "ct24",
    name: "ČT24",
    url: "https://ct24.ceskatelevize.cz/",
    // https://ct24.ceskatelevize.cz/clanek/domaci/nazev-clanku-379831
    article: /^https?:\/\/ct24\.ceskatelevize\.cz\/clanek\/[a-z0-9-]+\/[a-z0-9-]+-\d{5,}\/?$/i,
    strip: ".wc-prefix",
    color: "#0f8a6c",
  },
  {
    id: "e15",
    name: "E15",
    url: "https://www.e15.cz/",
    // https://www.e15.cz/byznys/finance-a-bankovnictvi/nazev-clanku-1437735
    article: /^https?:\/\/(www\.)?e15\.cz\/[a-z0-9-]+(\/[a-z0-9-]+)*-\d{6,8}\/?$/i,
    // titulek je čistě v atributu title odkazu (vedle bývá rubrika nebo štítek)
    titleAttr: true,
    color: "#7b3fa6",
  },
  {
    id: "irozhlas",
    // RSS řadí podle času vydání, ne podle titulní strany, proto „nejnovější“.
    name: "iROZHLAS – nejnovější",
    url: "https://www.irozhlas.cz/",
    // https://www.irozhlas.cz/zpravy-domov/nazev-clanku_2611281251_vsn
    article: /^https?:\/\/(www\.)?irozhlas\.cz\/[a-z0-9-]+(\/[a-z0-9-]+)?\/[a-z0-9-]+_\d{10}_[a-z]+\/?$/i,
    // Titulní strana vrací serverům GitHubu HTTP 403 (Cloudflare). Blokaci neobcházíme,
    // dokud ČRo stahování nepovolí, bereme oficiální RSS kanál.
    feed: "https://www.irozhlas.cz/rss/irozhlas",
    feedOnly: true,
    color: "#d81b6a",
  },
];

export const getSite = (id) => SITES.find((s) => s.id === id);
