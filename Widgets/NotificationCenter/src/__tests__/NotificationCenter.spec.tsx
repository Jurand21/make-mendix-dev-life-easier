import { act, fireEvent, render, screen } from "@testing-library/react";
import { NotificationCenter } from "../NotificationCenter";
import { check, getProperties } from "../NotificationCenter.editorConfig";
import { placeAt } from "../components/Panel";
import { badgeText, forgetKnown, Notice, takeNew, timeText, toKind } from "../notifications";
import type { NotificationCenterContainerProps } from "../../typings/NotificationCenterProps";

type Row = { id: string; title: string; message?: string; type?: string; read?: boolean; date?: Date };
const value = <T,>(v: T): never => ({ status: "available", value: v } as never);
const attribute = (key: keyof Row): never =>
    ({ id: `attr_${key}`, sortable: true, get: (item: Row) => ({ status: "available", value: item[key] }) } as never);
const list = (items: Row[] | undefined, status = "available", hasMoreItems = false): any => ({
    status,
    items,
    hasMoreItems,
    setLimit: jest.fn(),
    setSortOrder: jest.fn(),
    reload: jest.fn()
});

function props(notifications: any, extra: Record<string, unknown> = {}): NotificationCenterContainerProps {
    return {
        name: "bell1",
        class: "",
        notifications,
        titleAttribute: attribute("title"),
        messageAttribute: attribute("message"),
        typeAttribute: attribute("type"),
        readAttribute: attribute("read"),
        dateAttribute: attribute("date"),
        refreshSeconds: 30,
        maxItems: 50,
        showToasts: true,
        visibleItems: 5,
        listWidth: 360,
        listMaxHeight: 0,
        listPosition: "belowLeft",
        toastPosition: "topRight",
        toastOffset: 16,
        maxToasts: 3,
        toastSeconds: 6,
        closeOnClick: false,
        headerText: value("Notifications"),
        emptyText: value("Nothing here"),
        markAllText: value("Mark all"),
        unreadText: value("unread"),
        closeText: value("Close"),
        ...extra
    } as unknown as NotificationCenterContainerProps;
}

const row = (id: string, minute: number, extra: Partial<Row> = {}): Row => ({
    id,
    title: `T${id}`,
    type: "Info",
    read: false,
    date: new Date(2026, 0, 1, 10, minute),
    ...extra
});
const bell = (): HTMLElement => screen.getByRole("button", { name: /^Notifications/ });
const toasts = (): string[] =>
    Array.from(document.querySelectorAll(".mde-notif-toast .mde-notif-title"), e => e.textContent!);
const hideTab = (hidden: boolean): void => {
    Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
    act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
    });
};

beforeEach(() => {
    jest.useFakeTimers();
    forgetKnown();
});
afterEach(() => {
    hideTab(false);
    jest.useRealTimers();
});

describe("bell and list", () => {
    it("counts unread notifications and asks for unread first", () => {
        const source = list([row("1", 1), row("2", 2, { read: true }), row("3", 3)]);
        render(<NotificationCenter {...props(source)} />);
        expect(bell().getAttribute("aria-label")).toBe("Notifications, unread: 2");
        expect(source.setLimit).toHaveBeenCalledWith(50);
        expect(source.setSortOrder).toHaveBeenCalledWith([
            ["attr_read", "asc"],
            ["attr_date", "desc"]
        ]);
    });

    it("lists the newest first, closes on Escape and gives the focus back", () => {
        render(<NotificationCenter {...props(list([row("1", 1), row("2", 2, { read: true })]))} />);
        fireEvent.click(bell());
        const titles = Array.from(document.querySelectorAll(".mde-notif-panel .mde-notif-title"), e => e.textContent);
        expect(titles).toEqual(["T2", "T1"]);
        expect(document.activeElement).toBe(screen.getByRole("dialog"));
        fireEvent.keyDown(document, { key: "Escape" });
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(document.activeElement).toBe(bell());
    });

    it("closes on a click outside", () => {
        render(<NotificationCenter {...props(list([]))} />);
        fireEvent.click(bell());
        expect(screen.getByText("Nothing here")).toBeTruthy();
        fireEvent.mouseDown(document.body);
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("runs the action for the clicked notification and stays open", () => {
        const execute = jest.fn();
        const get = jest.fn(() => ({ canExecute: true, isExecuting: false, execute }));
        const rows = [row("1", 1), row("2", 2)];
        const p = props(list(rows), { onItemClick: { get } });
        const view = render(<NotificationCenter {...p} />);
        fireEvent.click(bell());
        fireEvent.click(screen.getByText("T1"));
        expect(get).toHaveBeenCalledWith(rows[0]);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("dialog")).toBeTruthy();
        view.rerender(<NotificationCenter {...p} closeOnClick />);
        fireEvent.click(screen.getByText("T2"));
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("offers mark all as read only when something is unread and the action can run", () => {
        const execute = jest.fn();
        const onMarkAllRead = { canExecute: true, isExecuting: false, execute };
        const view = render(<NotificationCenter {...props(list([row("1", 1)]), { onMarkAllRead })} />);
        fireEvent.click(bell());
        fireEvent.click(screen.getByText("Mark all"));
        expect(execute).toHaveBeenCalledTimes(1);
        view.rerender(<NotificationCenter {...props(list([row("1", 1, { read: true })]), { onMarkAllRead })} />);
        expect(screen.queryByText("Mark all")).toBeNull();
    });

    it("keeps the list during a reload", () => {
        const view = render(<NotificationCenter {...props(list([row("1", 1)]))} />);
        view.rerender(<NotificationCenter {...props(list(undefined, "loading"))} />);
        expect(bell().getAttribute("aria-label")).toContain("unread: 1");
    });
});

describe("size and position of the list", () => {
    const rect = (left: number, top: number): DOMRect => ({ left, top, right: left + 40, bottom: top + 40 } as DOMRect);
    const at = (r: DOMRect, extra = {}): any =>
        placeAt(r, 1000, 800, { position: "belowLeft", width: 360, maxHeight: 0, ...extra });

    it("shows only the first rows and scrolls the rest", () => {
        const spies = [
            jest.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(60),
            jest.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
                return 45 + 60 * Array.from(this.parentElement?.children ?? []).indexOf(this);
            })
        ];
        const rows = Array.from({ length: 12 }, (_, n) => row(String(n), n));
        const view = render(<NotificationCenter {...props(list(rows))} />);
        fireEvent.click(bell());
        const ul = document.querySelector<HTMLElement>(".mde-notif-list")!;
        expect(ul.children).toHaveLength(12);
        expect(ul.style.maxHeight).toBe("300px");
        view.rerender(<NotificationCenter {...props(list(rows), { visibleItems: 2 })} />);
        expect(ul.style.maxHeight).toBe("120px");
        view.rerender(<NotificationCenter {...props(list(rows), { visibleItems: 0 })} />);
        expect(ul.style.maxHeight).toBe("");
        view.rerender(<NotificationCenter {...props(list(rows.slice(0, 5)))} />);
        expect(ul.style.maxHeight).toBe("");
        spies.forEach(s => s.mockRestore());
    });

    it("opens on the chosen side and stays in the window", () => {
        expect(at(rect(500, 100))).toEqual({ left: 180, width: 360, top: 148, maxHeight: 644 });
        expect(at(rect(500, 100), { position: "belowRight" }).left).toBe(500);
        expect(at(rect(950, 100), { position: "belowRight" }).left).toBe(632);
        expect(at(rect(500, 600), { position: "aboveRight" })).toEqual({
            left: 500,
            width: 360,
            bottom: 208,
            maxHeight: 584
        });
        expect(at(rect(500, 100), { width: 5000 })).toMatchObject({ left: 8, width: 984 });
    });

    it("limits the height and turns to the other side when there is no space", () => {
        expect(at(rect(500, 100), { maxHeight: 300 }).maxHeight).toBe(300);
        expect(at(rect(500, 700))).toMatchObject({ bottom: 108, maxHeight: 684 });
        expect(at(rect(500, 50), { position: "aboveLeft" })).toMatchObject({ top: 98 });
    });
});

describe("pop-ups", () => {
    it("keeps the newest within the maximum and uses the position and distance", () => {
        const extra = { maxToasts: 2, toastPosition: "bottomCenter", toastOffset: 80, toastSeconds: 0 };
        const view = render(<NotificationCenter {...props(list([]), extra)} />);
        view.rerender(<NotificationCenter {...props(list([row("1", 1), row("2", 2)]), extra)} />);
        view.rerender(<NotificationCenter {...props(list([row("1", 1), row("2", 2), row("3", 3)]), extra)} />);
        expect(toasts()).toEqual(["T2", "T3"]);
        const region = document.querySelector<HTMLElement>(".mde-notif-bottomCenter")!;
        expect([region.style.bottom, region.style.top]).toEqual(["80px", ""]);
    });

    it("shows none for the first load, then only the new unread ones", () => {
        const view = render(<NotificationCenter {...props(list(undefined, "loading"))} />);
        view.rerender(<NotificationCenter {...props(list([row("1", 1)]))} />);
        expect(toasts()).toEqual([]);
        view.rerender(<NotificationCenter {...props(list([row("1", 1), row("2", 2), row("3", 3, { read: true })]))} />);
        expect(toasts()).toEqual(["T2"]);
        act(() => {
            jest.advanceTimersByTime(6000);
        });
        expect(toasts()).toEqual([]);
    });

    it("shows at most three, does not repeat them after a remount and can be closed", () => {
        const first = render(<NotificationCenter {...props(list([]))} />);
        const rows = [1, 2, 3, 4, 5].map(n => row(String(n), n));
        first.rerender(<NotificationCenter {...props(list(rows))} />);
        expect(toasts()).toEqual(["T3", "T4", "T5"]);
        fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
        expect(toasts()).toEqual(["T4", "T5"]);
        first.unmount();
        render(<NotificationCenter {...props(list(rows))} />);
        expect(toasts()).toEqual([]);
    });

    it("stays while the pointer is on it, and forever with 0 seconds", () => {
        const view = render(<NotificationCenter {...props(list([]))} />);
        view.rerender(<NotificationCenter {...props(list([row("1", 1)]))} />);
        const toast = document.querySelector(".mde-notif-toast")!;
        fireEvent.mouseEnter(toast);
        act(() => {
            jest.advanceTimersByTime(60000);
        });
        expect(toasts()).toEqual(["T1"]);
        view.rerender(<NotificationCenter {...props(list([row("1", 1)]), { toastSeconds: 0 })} />);
        fireEvent.mouseLeave(toast);
        act(() => {
            jest.advanceTimersByTime(60000);
        });
        expect(toasts()).toEqual(["T1"]);
    });

    it("can be turned off", () => {
        const view = render(<NotificationCenter {...props(list([]), { showToasts: false })} />);
        view.rerender(<NotificationCenter {...props(list([row("1", 1)]), { showToasts: false })} />);
        expect(toasts()).toEqual([]);
        expect(bell().getAttribute("aria-label")).toContain("unread: 1");
    });
});

describe("refresh", () => {
    it("reloads on the interval, stops in a hidden tab and catches up on return", () => {
        const source = list([]);
        render(<NotificationCenter {...props(source)} />);
        act(() => {
            jest.advanceTimersByTime(60000);
        });
        expect(source.reload).toHaveBeenCalledTimes(2);
        hideTab(true);
        act(() => {
            jest.advanceTimersByTime(300000);
        });
        expect(source.reload).toHaveBeenCalledTimes(2);
        hideTab(false);
        expect(source.reload).toHaveBeenCalledTimes(3);
        act(() => {
            jest.advanceTimersByTime(30000);
        });
        expect(source.reload).toHaveBeenCalledTimes(4);
    });

    it("never reloads with 0, during a load or after unmount, and keeps 5 seconds as the minimum", () => {
        const off = list([]);
        render(<NotificationCenter {...props(off, { refreshSeconds: 0 })} />).unmount();
        const busy = list(undefined, "loading");
        render(<NotificationCenter {...props(busy)} />).unmount();
        const fast = list([]);
        const view = render(<NotificationCenter {...props(fast, { refreshSeconds: 1 })} />);
        act(() => {
            jest.advanceTimersByTime(10000);
        });
        expect(fast.reload).toHaveBeenCalledTimes(2);
        view.unmount();
        act(() => {
            jest.advanceTimersByTime(60000);
        });
        expect([off, busy, fast].map(l => l.reload.mock.calls.length)).toEqual([0, 0, 2]);
    });
});

describe("helpers", () => {
    it("formats the badge", () => {
        const many = (n: number): Notice[] => Array.from({ length: n }, () => ({ read: false } as Notice));
        expect([badgeText([], false), badgeText(many(50), true), badgeText(many(50), false)]).toEqual([
            "",
            "50+",
            "50"
        ]);
        expect(badgeText(many(100), false)).toBe("99+");
        expect(badgeText([...many(3), { read: true } as Notice], true)).toBe("3");
    });

    it("formats the time", () => {
        const now = new Date(2026, 0, 10, 12).getTime();
        const ago = (seconds: number): string => timeText(new Date(now - seconds * 1000), now, "en-US");
        expect([ago(-5), ago(20), ago(300), ago(7200), ago(90000)]).toEqual([
            "now",
            "now",
            "5 minutes ago",
            "2 hours ago",
            "yesterday"
        ]);
        expect(ago(9 * 86400)).toBe("1/1/2026");
        expect(timeText(undefined, now, "en-US")).toBe("");
    });

    it("maps types without case and falls back to info", () => {
        expect(["Error", "warning", "SUCCESS", "x", undefined].map(toKind)).toEqual([
            "error",
            "warning",
            "success",
            "info",
            "info"
        ]);
    });

    it("checks the settings and hides the pop-up settings", () => {
        const ok = { refreshSeconds: 30, maxItems: 50, toastSeconds: 6, onItemClick: {}, showToasts: false } as never;
        expect(check(ok)).toEqual([]);
        const bad = { refreshSeconds: 2, maxItems: 0, toastSeconds: -1, onItemClick: null } as never;
        expect(check(bad).map(p => p.property)).toEqual(["refreshSeconds", "maxItems", "toastSeconds", "onItemClick"]);
        const sizes = { visibleItems: 60, listWidth: 100, listMaxHeight: -1, toastOffset: -1, maxToasts: 0 };
        expect(check({ ...(ok as object), ...sizes } as never).map(p => p.property)).toEqual(Object.keys(sizes));
        const groups = [
            { caption: "a", propertyGroups: [{ caption: "b", properties: [{ key: "toastSeconds", caption: "" }] }] }
        ];
        expect(getProperties(ok, groups)[0].propertyGroups![0].properties).toEqual([]);
    });
});

describe("old notifications that move into the loaded part", () => {
    const notice = (id: string, minute: number, read = false): Notice => ({
        id,
        title: `T${id}`,
        message: "",
        kind: "info",
        read,
        date: new Date(2026, 0, 1, 10, minute)
    });

    it("does not show a pop-up for an older notification that appears after one was read", () => {
        // Maximum notifications is 2 and three are unread: the oldest one (T1) is not loaded.
        const view = render(<NotificationCenter {...props(list([row("3", 3), row("2", 2)], "available", true))} />);
        expect(toasts()).toEqual([]);
        // The user reads T3. T1 moves into the loaded part: it is old, not new.
        const afterRead = list([row("2", 2), row("1", 1), row("3", 3, { read: true })], "available", false);
        view.rerender(<NotificationCenter {...props(afterRead)} />);
        expect(toasts()).toEqual([]);
        // A really new one still pops up.
        const withNew = list([row("4", 4), row("2", 2), row("1", 1), row("3", 3, { read: true })]);
        view.rerender(<NotificationCenter {...props(withNew)} />);
        expect(toasts()).toEqual(["T4"]);
    });

    it("takeNew: after a partial load only a later date counts as new", () => {
        expect(takeNew("k", [notice("3", 3), notice("2", 2)], 3, true)).toEqual([]);
        const next = takeNew("k", [notice("4", 4), notice("3", 3), notice("1", 1)], 3, true);
        expect(next.map(n => n.id)).toEqual(["4"]);
        // T1 is known now and does not come back later.
        expect(takeNew("k", [notice("4", 4), notice("3", 3), notice("1", 1)], 3, false)).toEqual([]);
    });

    it("takeNew: after a full load every unseen unread notification is new, also with an older date", () => {
        expect(takeNew("k", [notice("3", 3)], 3, false)).toEqual([]);
        expect(takeNew("k", [notice("3", 3), notice("1", 1)], 3, false).map(n => n.id)).toEqual(["1"]);
    });

    it("takeNew: a notification without a date is still shown", () => {
        expect(takeNew("k", [notice("3", 3)], 3, true)).toEqual([]);
        const noDate: Notice = { ...notice("9", 0), date: undefined };
        expect(takeNew("k", [notice("3", 3), noDate], 3, true).map(n => n.id)).toEqual(["9"]);
    });
});
