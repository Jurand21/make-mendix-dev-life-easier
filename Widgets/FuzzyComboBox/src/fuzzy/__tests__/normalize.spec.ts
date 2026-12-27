import { normalize, normalizeChar, sharpSSpelling } from "../normalize";

describe("normalize", () => {
    const samples = [
        "Łódź",
        "Kraków Sp. z o.o.",
        "Gdańsk",
        "Żółć gęślą jaźń",
        "Straße Müller Äpfel Öl Über",
        "Ærø Østerbro Åarhus Đakovo",
        "İstanbul ığdır Şişli Çorum",
        "Œuvre café naïve"
    ];

    it.each(samples)("preserves length for %s", sample => {
        expect(normalize(sample)).toHaveLength(sample.length);
    });

    it("maps Łódź to lodz", () => {
        expect(normalize("Łódź")).toBe("lodz");
    });

    it("strips Polish diacritics", () => {
        expect(normalize("ĄĆĘŁŃÓŚŹŻ ąćęłńóśźż")).toBe("acelnoszz acelnoszz");
    });

    it("maps letters that NFD does not decompose", () => {
        expect(normalizeChar("ł")).toBe("l");
        expect(normalizeChar("Ł")).toBe("l");
        expect(normalizeChar("đ")).toBe("d");
        expect(normalizeChar("ø")).toBe("o");
        expect(normalizeChar("ß")).toBe("s");
        expect(normalizeChar("æ")).toBe("a");
        expect(normalizeChar("œ")).toBe("o");
        expect(normalizeChar("ı")).toBe("i");
    });

    it("handles German, Nordic and Turkish letters", () => {
        expect(normalize("Müller")).toBe("muller");
        expect(normalize("Århus")).toBe("arhus");
        expect(normalize("İstanbul")).toBe("istanbul");
    });

    it("always returns exactly one character", () => {
        for (const c of ["a", "Ä", "İ", "\u0301", " ", "1", "\ud83d"]) {
            expect(normalizeChar(c)).toHaveLength(1);
        }
    });
});

describe("Korean", () => {
    it("keeps a Hangul syllable whole", () => {
        expect(normalize("\ud55c\uad6d")).toBe("\ud55c\uad6d");
        expect(normalizeChar("\ud638")).toBe("\ud638");
        // Same first consonant, different syllable.
        expect(normalizeChar("\ud55c")).not.toBe(normalizeChar("\ud638"));
    });
});

describe("sharpSSpelling", () => {
    it("gives the ss query a single s for a text with \u00df", () => {
        expect(sharpSSpelling("Strasse", "Hauptstra\u00dfe")).toBe("strase");
    });
    it("gives the \u00df query a double s", () => {
        expect(sharpSSpelling("stra\u00dfe", "Hauptstrasse")).toBe("strasse");
    });
    it("gives nothing when the query has neither, or the text has no \u00df", () => {
        expect(sharpSSpelling("warszawa", "Stra\u00dfe")).toBeUndefined();
        expect(sharpSSpelling("massa", "Masa")).toBeUndefined();
    });
});
