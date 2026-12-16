import { fireEvent, render, screen } from "@testing-library/react";
import { formatMore, RelatedListView, RelatedListViewProps, splitItems } from "../RelatedListView";

const items = [
    { id: "1", caption: "Alpha" },
    { id: "2", caption: "Beta" },
    { id: "3", caption: "Gamma" },
    { id: "4", caption: "Delta" }
];

function view(over: Partial<RelatedListViewProps> = {}): ReturnType<typeof render> {
    return render(
        <RelatedListView
            state={{ kind: "ready", items }}
            display="text"
            separator=", "
            labelStyle="default"
            maxItems={0}
            moreText="+{count} more"
            {...over}
        />
    );
}

describe("RelatedListView", () => {
    it("shows the captions of the text display in one line with the separator", () => {
        const { container } = view();
        expect(container.textContent).toBe("Alpha, Beta, Gamma, Delta");
    });

    it("uses a custom separator", () => {
        const { container } = view({ separator: " | " });
        expect(container.textContent).toBe("Alpha | Beta | Gamma | Delta");
    });

    it("cuts the text at the maximum and adds the more text with the hidden count", () => {
        const { container } = view({ maxItems: 2 });
        expect(container.textContent).toBe("Alpha, Beta, +2 more");
    });

    it("shows everything when the maximum is 0 or at least the number of items", () => {
        expect(view({ maxItems: 0 }).container.textContent).toBe("Alpha, Beta, Gamma, Delta");
        expect(view({ maxItems: 4 }).container.textContent).toBe("Alpha, Beta, Gamma, Delta");
    });

    it("renders labels as a list with a label class, an aria label and the more item", () => {
        view({ display: "labels", labelStyle: "info", maxItems: 3, ariaLabel: "Deliveries" });
        const list = screen.getByRole("list", { name: "Deliveries" });
        const entries = screen.getAllByRole("listitem");
        expect(entries).toHaveLength(4);
        expect(entries[0].className).toContain("label label-info");
        expect(entries[3].textContent).toBe("+1 more");
        expect(list.className).toContain("related-list--labels");
    });

    it("shows the empty text, or nothing, when there are no items", () => {
        const { container } = view({ state: { kind: "ready", items: [] }, emptyText: "None" });
        expect(container.textContent).toBe("None");
        expect(view({ state: { kind: "ready", items: [] } }).container.textContent).toBe("");
    });

    it("shows a busy skeleton while loading", () => {
        const { container } = view({ state: { kind: "loading" } });
        expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
        expect(container.querySelector(".related-list__skeleton")).not.toBeNull();
        expect(container.textContent).toBe("");
    });

    it("shows the configuration message", () => {
        const { container } = view({ state: { kind: "missing-loader", message: "No loader" } });
        expect(container.textContent).toBe("No loader");
    });

    it("turns items into buttons when there is a click handler", () => {
        const onItemClick = jest.fn();
        view({ onItemClick, maxItems: 2 });
        fireEvent.click(screen.getByRole("button", { name: "Beta" }));
        expect(onItemClick).toHaveBeenCalledWith("2");
        expect(screen.getAllByRole("button")).toHaveLength(2);
    });

    it("splits items and formats the more text", () => {
        expect(splitItems(items, 3)).toEqual({ shown: items.slice(0, 3), hidden: 1 });
        expect(splitItems(items, 0).hidden).toBe(0);
        expect(formatMore("{count} further, {count}", 5)).toBe("5 further, 5");
    });
});
