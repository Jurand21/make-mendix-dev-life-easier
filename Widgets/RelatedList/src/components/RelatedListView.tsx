import classNames from "classnames";
import { ReactElement, ReactNode } from "react";
import type { RelatedItem } from "../store/relatedStore";

export type ViewState =
    | { kind: "loading" }
    | { kind: "missing-loader"; message: string }
    | { kind: "ready"; items: readonly RelatedItem[] };

export interface RelatedListViewProps {
    state: ViewState;
    display: "text" | "labels";
    separator: string;
    labelStyle: string;
    /** 0 shows all items. */
    maxItems: number;
    /** `{count}` is replaced by the number of hidden items. */
    moreText: string;
    emptyText?: string;
    ariaLabel?: string;
    className?: string;
    /** Set when the loader has an item click action: items become buttons. */
    onItemClick?: (itemId: string) => void;
}

/** Splits the items into the ones to show and the number of hidden ones. */
export function splitItems(
    items: readonly RelatedItem[],
    maxItems: number
): { shown: readonly RelatedItem[]; hidden: number } {
    if (maxItems > 0 && items.length > maxItems) {
        return { shown: items.slice(0, maxItems), hidden: items.length - maxItems };
    }
    return { shown: items, hidden: 0 };
}

export function formatMore(moreText: string, hidden: number): string {
    return moreText.split("{count}").join(String(hidden));
}

/** Only draws the state it gets: loading, error or the items as text or labels. */
export function RelatedListView(props: RelatedListViewProps): ReactElement {
    const { state, display, separator, labelStyle, maxItems, moreText, emptyText, ariaLabel, className, onItemClick } =
        props;

    if (state.kind === "loading") {
        return (
            <span className={classNames("related-list related-list--loading", className)} aria-busy="true">
                <span className="related-list__skeleton" aria-hidden="true" />
            </span>
        );
    }
    if (state.kind === "missing-loader") {
        return <span className={classNames("related-list related-list--error", className)}>{state.message}</span>;
    }
    if (state.items.length === 0) {
        return emptyText ? (
            <span className={classNames("related-list related-list--empty", className)}>{emptyText}</span>
        ) : (
            <span className={classNames("related-list related-list--empty", className)} />
        );
    }

    const { shown, hidden } = splitItems(state.items, maxItems);
    const more = hidden > 0 ? formatMore(moreText, hidden) : undefined;
    const content = (item: RelatedItem): ReactNode =>
        onItemClick ? (
            <button type="button" className="related-list__link" onClick={() => onItemClick(item.id)}>
                {item.caption}
            </button>
        ) : (
            item.caption
        );

    if (display === "labels") {
        return (
            <ul
                className={classNames("related-list related-list--labels", className)}
                aria-label={ariaLabel || undefined}
            >
                {shown.map(item => (
                    <li key={item.id} className={classNames("related-list__item label", `label-${labelStyle}`)}>
                        {content(item)}
                    </li>
                ))}
                {more !== undefined && <li className="related-list__more">{more}</li>}
            </ul>
        );
    }

    if (!onItemClick) {
        const text = [...shown.map(item => item.caption), ...(more !== undefined ? [more] : [])].join(separator);
        return <span className={classNames("related-list related-list--text", className)}>{text}</span>;
    }
    return (
        <span className={classNames("related-list related-list--text", className)}>
            {shown.map((item, index) => (
                <span key={item.id} className="related-list__item">
                    {index > 0 ? separator : ""}
                    {content(item)}
                </span>
            ))}
            {more !== undefined && (
                <span className="related-list__more">
                    {separator}
                    {more}
                </span>
            )}
        </span>
    );
}
