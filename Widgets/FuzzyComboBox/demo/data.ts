import type { ComboOption } from "../src/components/EnhancedComboBoxUI";

const CITIES = [
    "Warszawa",
    "Kraków",
    "Łódź",
    "Wrocław",
    "Poznań",
    "Gdańsk",
    "Szczecin",
    "Bydgoszcz",
    "Lublin",
    "Białystok",
    "Katowice",
    "Gdynia",
    "Częstochowa",
    "Radom",
    "Rzeszów",
    "Toruń",
    "Sosnowiec",
    "Kielce",
    "Gliwice",
    "Olsztyn",
    "Bielsko-Biała",
    "Bytom",
    "Zabrze",
    "Rybnik",
    "Ruda Śląska",
    "Tychy",
    "Opole",
    "Elbląg",
    "Płock",
    "Wałbrzych",
    "Gorzów Wielkopolski",
    "Zielona Góra",
    "Włocławek",
    "Tarnów",
    "Chorzów",
    "Koszalin",
    "Kalisz",
    "Legnica",
    "Grudziądz",
    "Słupsk",
    "Jaworzno",
    "Jastrzębie-Zdrój",
    "Nowy Sącz",
    "Jelenia Góra",
    "Siedlce",
    "Mysłowice",
    "Konin",
    "Piła",
    "Piotrków Trybunalski",
    "Inowrocław",
    "Lubin",
    "Ostrów Wielkopolski",
    "Suwałki",
    "Stargard",
    "Gniezno",
    "Ostrowiec Świętokrzyski",
    "Siemianowice Śląskie",
    "Głogów",
    "Pabianice",
    "Leszno",
    "Żory",
    "Zamość",
    "Pruszków",
    "Łomża",
    "Ełk",
    "Tomaszów Mazowiecki",
    "Chełm",
    "Mielec",
    "Kędzierzyn-Koźle",
    "Przemyśl",
    "Stalowa Wola",
    "Tczew",
    "Biała Podlaska",
    "Bełchatów",
    "Świdnica",
    "Będzin",
    "Zgierz",
    "Piekary Śląskie",
    "Racibórz",
    "Legionowo",
    "Ostrołęka",
    "Świętochłowice",
    "Starachowice",
    "Zawiercie",
    "Wejherowo",
    "Puławy",
    "Skarżysko-Kamienna",
    "Starogard Gdański",
    "Skierniewice",
    "Radomsko",
    "Rumia",
    "Kołobrzeg",
    "Zakopane",
    "Sopot",
    "Malbork",
    "Augustów",
    "Gniew",
    "Ciechanów",
    "Sieradz",
    "Świnoujście",
    "Krosno",
    "Nysa",
    "Wieliczka"
];

const ADJECTIVES = [
    "Polska",
    "Nowa",
    "Duża",
    "Zielona",
    "Baltic",
    "Euro",
    "Silesia",
    "Mazowiecka",
    "Krakowska",
    "Gdańska",
    "Śląska",
    "Wielkopolska",
    "Tatrzańska",
    "Odrzańska",
    "Wiślana"
];
const NOUNS = [
    "Budowlana",
    "Transport",
    "Logistyka",
    "Energia",
    "Handel",
    "Technologie",
    "Meble",
    "Spedycja",
    "Usługi",
    "Projekt",
    "Import",
    "Systemy",
    "Przemysł",
    "Budownictwo",
    "Żywność"
];
const SUFFIXES = ["Sp. z o.o.", "S.A.", "Sp. j.", "Sp. k.", "Sp. z o.o. Sp. k.", "GmbH", "Ltd."];

const PRODUCT_NOUNS = [
    "Śruba",
    "Nakrętka",
    "Wkręt",
    "Podkładka",
    "Kołek",
    "Zawias",
    "Uchwyt",
    "Łożysko",
    "Zawór",
    "Złączka",
    "Przewód",
    "Wtyczka"
];
const PRODUCT_MODS = [
    "ocynkowana",
    "nierdzewna",
    "mosiężna",
    "stalowa",
    "plastikowa",
    "wzmocniona",
    "miniaturowa",
    "przemysłowa"
];

function lcg(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

export function cityOptions(): ComboOption[] {
    return CITIES.map((c, i) => ({ id: `city-${i}`, caption: c }));
}

export function companyOptions(): ComboOption[] {
    const rnd = lcg(42);
    // Fixed entries so every "try these" query in the demo has a match.
    const fixed = ["Euro Systemy Sp. z o.o.", "Krakowska Meble S.A."];
    const seen = new Set<string>(fixed);
    const out: ComboOption[] = fixed.map((caption, i) => ({ id: `co-fixed-${i}`, caption }));
    while (out.length < 200) {
        const name = `${ADJECTIVES[Math.floor(rnd() * ADJECTIVES.length)]} ${NOUNS[Math.floor(rnd() * NOUNS.length)]} ${
            SUFFIXES[Math.floor(rnd() * SUFFIXES.length)]
        }`;
        if (seen.has(name)) {
            continue;
        }
        seen.add(name);
        out.push({ id: `co-${out.length}`, caption: name });
    }
    return out;
}

export function productOptions(): ComboOption[] {
    const rnd = lcg(7);
    const out: ComboOption[] = [];
    for (let i = 0; i < 5000; i++) {
        const noun = PRODUCT_NOUNS[Math.floor(rnd() * PRODUCT_NOUNS.length)];
        const mod = PRODUCT_MODS[Math.floor(rnd() * PRODUCT_MODS.length)];
        const size = `M${2 + Math.floor(rnd() * 20)}x${5 + Math.floor(rnd() * 80)}`;
        const code = `${noun.slice(0, 2).toUpperCase()}-${String(1000 + i)}`;
        out.push({ id: `p-${i}`, caption: `${noun} ${mod} ${size}`, searchText: `${code} ${noun} ${mod} ${size}` });
    }
    return out;
}

export interface Example {
    key: string;
    title: string;
    description: string;
    options: () => ComboOption[];
    tryThese: string[];
}

export const EXAMPLES: Example[] = [
    {
        key: "cities",
        title: "Polish cities (about 100)",
        description: "Missing diacritics, typos and transpositions.",
        options: cityOptions,
        tryThese: ["lodz", "warszwa", "gdasnk", "krakow", "wrclw", "bielsko biala", "zielona", "jastrz zdroj"]
    },
    {
        key: "companies",
        title: "Companies with legal suffixes (200)",
        description: "Multi-word queries and abbreviations.",
        options: companyOptions,
        tryThese: ["pol bud", "slask trans", "gmbh", "nowa en sp", "euro systmy", "krak meb"]
    },
    {
        key: "products",
        title: "5,000 generated products with a code in searchText",
        description: "The code is searchable but not shown. Try a code such as SR-1042.",
        options: productOptions,
        tryThese: ["sr-1042", "srba ocynk m8", "zawor nierdz", "wtyczka plast", "lozysko", "KO-3"]
    }
];
