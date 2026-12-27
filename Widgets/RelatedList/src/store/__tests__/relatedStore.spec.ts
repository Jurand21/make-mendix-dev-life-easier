import { getStore, RelatedStore } from "../relatedStore";

let counter = 0;
const fresh = (): RelatedStore => getStore(`store-${counter++}`);
const flush = (): Promise<void> => Promise.resolve();

describe("RelatedStore", () => {
    it("tells the loader once about a burst of 50 cells that mount in the same tick", async () => {
        const store = fresh();
        const listener = jest.fn();
        store.subscribeKeys(listener);
        for (let i = 0; i < 50; i++) {
            store.registerRow(`k${i}`);
        }
        expect(listener).not.toHaveBeenCalled();
        await flush();
        expect(listener).toHaveBeenCalledTimes(1);
        expect(store.mountedKeys()).toHaveLength(50);
    });

    it("counts cells with the same key and removes the key when the last one unmounts", async () => {
        const store = fresh();
        const first = store.registerRow("a");
        const second = store.registerRow("a");
        first();
        first(); // calling it twice must not remove the second cell
        expect(store.mountedKeys()).toEqual(["a"]);
        second();
        expect(store.mountedKeys()).toEqual([]);
    });

    it("notifies the loader about unmounts as well", async () => {
        const store = fresh();
        const unregister = store.registerRow("a");
        await flush();
        const listener = jest.fn();
        store.subscribeKeys(listener);
        unregister();
        await flush();
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it("gives a cell loading until its key is published, then the items", () => {
        const store = fresh();
        expect(store.getSnapshot("a")).toEqual({ status: "loading" });
        store.publish(new Map([["a", [{ id: "1", caption: "One" }]]]), ["a", "b"]);
        expect(store.getSnapshot("a")).toEqual({ status: "ready", items: [{ id: "1", caption: "One" }] });
        expect(store.getSnapshot("b")).toEqual({ status: "ready", items: [] });
        expect(store.getSnapshot("c")).toEqual({ status: "loading" });
        expect(store.isLoaded("a")).toBe(true);
        expect(store.isLoaded("c")).toBe(false);
    });

    it("re-renders only the cells whose own group changed and keeps the snapshot object otherwise", () => {
        const store = fresh();
        const a = jest.fn();
        const b = jest.fn();
        store.subscribe("a", a);
        store.subscribe("b", b);
        store.publish(
            new Map([
                ["a", [{ id: "1", caption: "One" }]],
                ["b", [{ id: "2", caption: "Two" }]]
            ]),
            ["a", "b"]
        );
        expect(a).toHaveBeenCalledTimes(1);
        expect(b).toHaveBeenCalledTimes(1);
        const before = store.getSnapshot("b");
        store.publish(
            new Map([
                ["a", [{ id: "1", caption: "One!" }]],
                ["b", [{ id: "2", caption: "Two" }]]
            ]),
            ["a", "b"]
        );
        expect(a).toHaveBeenCalledTimes(2);
        expect(b).toHaveBeenCalledTimes(1);
        expect(store.getSnapshot("b")).toBe(before);
    });

    it("forgets keys of an older publish and puts their cells back to loading", () => {
        const store = fresh();
        const a = jest.fn();
        store.publish(new Map([["a", [{ id: "1", caption: "One" }]]]), ["a"]);
        store.subscribe("a", a);
        store.publish(new Map([["b", [{ id: "2", caption: "Two" }]]]), ["b"]);
        expect(a).toHaveBeenCalledTimes(1);
        expect(store.getSnapshot("a")).toEqual({ status: "loading" });
    });

    it("with complete data every unknown key is empty instead of loading", () => {
        const store = fresh();
        store.publish(new Map([["a", [{ id: "1", caption: "One" }]]]), ["a"], true);
        expect(store.getSnapshot("never-seen")).toEqual({ status: "ready", items: [] });
        expect(store.isLoaded("never-seen")).toBe(true);
    });

    it("puts cells back to loading when the loader goes away", () => {
        const store = fresh();
        const detach = store.attachLoader();
        store.publish(new Map([["a", [{ id: "1", caption: "One" }]]]), ["a"]);
        const listener = jest.fn();
        store.subscribe("a", listener);
        detach();
        expect(store.hasLoader()).toBe(false);
        expect(listener).toHaveBeenCalled();
        expect(store.getSnapshot("a")).toEqual({ status: "loading" });
    });

    it("warns once about two loaders with one name", () => {
        const store = fresh();
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        store.attachLoader();
        store.attachLoader();
        store.attachLoader();
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    it("hands out the same store for the same name, and a different one for another name", () => {
        expect(getStore("x-same")).toBe(getStore("x-same"));
        expect(getStore("x-same")).not.toBe(getStore("x-other"));
    });

    it("is shared by two copies of the module (the loader and the cells are separate bundles)", () => {
        let copyA: typeof import("../relatedStore") | undefined;
        let copyB: typeof import("../relatedStore") | undefined;
        jest.isolateModules(() => {
            copyA = require("../relatedStore");
        });
        jest.isolateModules(() => {
            copyB = require("../relatedStore");
        });
        expect(copyA).not.toBe(copyB);
        const cellSide = copyA!.getStore("shared-between-bundles");
        const loaderSide = copyB!.getStore("shared-between-bundles");
        expect(cellSide).toBe(loaderSide);
        cellSide.registerRow("row-1");
        expect(loaderSide.mountedKeys()).toEqual(["row-1"]);
    });
});

describe("RelatedStore with two loaders of one name (a page and a pop-up)", () => {
    const one = [{ id: "1", caption: "One" }];
    const two = [{ id: "2", caption: "Two" }];

    it("keeps the data of each loader: a publish of one does not remove the rows of the other", () => {
        const store = fresh();
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const page = {};
        const popup = {};
        store.attachLoader(page);
        store.attachLoader(popup);
        store.publish(new Map([["a", one]]), ["a"], false, page);
        const listener = jest.fn();
        store.subscribe("a", listener);
        store.publish(new Map([["b", two]]), ["b"], false, popup);
        expect(store.getSnapshot("a")).toEqual({ status: "ready", items: one });
        expect(store.getSnapshot("b")).toEqual({ status: "ready", items: two });
        expect(listener).not.toHaveBeenCalled();
        expect(store.isLoaded("a", page)).toBe(true);
        expect(store.isLoaded("a", popup)).toBe(false);
    });

    it("prefers the loader that has items when the other one only knows the key as empty", () => {
        const store = fresh();
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const page = {};
        const popup = {};
        store.attachLoader(page);
        store.attachLoader(popup);
        store.publish(new Map(), ["a"], false, popup);
        expect(store.getSnapshot("a")).toEqual({ status: "ready", items: [] });
        store.publish(new Map([["a", one]]), ["a"], false, page);
        expect(store.getSnapshot("a")).toEqual({ status: "ready", items: one });
        store.publish(new Map(), ["a", "b"], false, popup);
        expect(store.getSnapshot("a")).toEqual({ status: "ready", items: one });
    });

    it("removes only the data of the loader that goes away", () => {
        const store = fresh();
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const page = {};
        const popup = {};
        store.attachLoader(page);
        const closePopup = store.attachLoader(popup);
        store.publish(new Map([["a", one]]), ["a"], false, page);
        store.publish(new Map([["b", two]]), ["b"], false, popup);
        const a = jest.fn();
        const b = jest.fn();
        store.subscribe("a", a);
        store.subscribe("b", b);
        closePopup();
        expect(store.hasLoader()).toBe(true);
        expect(store.getSnapshot("a")).toEqual({ status: "ready", items: one });
        expect(store.getSnapshot("b")).toEqual({ status: "loading" });
        expect(a).not.toHaveBeenCalled();
        expect(b).toHaveBeenCalledTimes(1);
    });

    it("keeps the click action of each loader", () => {
        const store = fresh();
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const page = {};
        const popup = {};
        store.attachLoader(page);
        const closePopup = store.attachLoader(popup);
        const pageClick = jest.fn();
        const popupClick = jest.fn();
        store.setItemClick(pageClick, page);
        store.setItemClick(popupClick, popup);
        store.publish(new Map([["a", one]]), ["a"], false, page);
        store.publish(new Map([["b", two]]), ["b"], false, popup);
        store.clickItem("1");
        expect(pageClick).toHaveBeenCalledWith("1");
        expect(popupClick).not.toHaveBeenCalled();
        store.clickItem("2");
        expect(popupClick).toHaveBeenCalledWith("2");
        expect(pageClick).toHaveBeenCalledTimes(1);
        closePopup();
        store.setItemClick(undefined, popup);
        expect(store.canClickItems()).toBe(true);
        store.clickItem("1");
        expect(pageClick).toHaveBeenCalledTimes(2);
        expect(popupClick).toHaveBeenCalledTimes(1);
    });

    it("runs one action when both loaders have the clicked object: the one of the newest loader", () => {
        const store = fresh();
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const page = {};
        const popup = {};
        const pageClick = jest.fn();
        const popupClick = jest.fn();
        store.attachLoader(page);
        store.setItemClick(pageClick, page);
        store.attachLoader(popup);
        store.setItemClick(popupClick, popup);
        store.publish(new Map([["a", one]]), ["a"], false, page);
        store.publish(new Map([["a", one]]), ["a"], false, popup);
        store.clickItem("1");
        expect(popupClick).toHaveBeenCalledTimes(1);
        expect(pageClick).not.toHaveBeenCalled();
    });

    it("keeps nothing of a loader after it is gone", () => {
        const store = fresh();
        const page = {};
        const detach = store.attachLoader(page);
        store.setItemClick(jest.fn(), page);
        // React runs the clean-ups in this order.
        detach();
        store.setItemClick(undefined, page);
        expect((store as unknown as { parts: Map<object, unknown> }).parts.size).toBe(0);
    });
});
