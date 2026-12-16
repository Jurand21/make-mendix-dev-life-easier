// Tiny stand-in for big.js (Mendix Integer parameters arrive as Big objects).
export class Big {
    constructor(v) {
        this.v = Number(v);
    }
    toNumber() {
        return this.v;
    }
}
