import { Fragment, ReactElement } from "react";

export interface HighlightProps {
    text: string;
    ranges?: ReadonlyArray<readonly [number, number]>;
}

/** Renders text with the given [start, endExclusive) ranges wrapped in <mark class="enhanced-combobox__match">. */
export function Highlight({ text, ranges }: HighlightProps): ReactElement {
    if (!ranges || ranges.length === 0) {
        return <>{text}</>;
    }
    const parts: ReactElement[] = [];
    let pos = 0;
    const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
    sorted.forEach(([rawStart, rawEnd], i) => {
        const start = Math.max(pos, Math.min(rawStart, text.length));
        const end = Math.min(rawEnd, text.length);
        if (end <= start) {
            return;
        }
        if (start > pos) {
            parts.push(<Fragment key={`t${i}`}>{text.slice(pos, start)}</Fragment>);
        }
        parts.push(
            <mark key={`m${i}`} className="enhanced-combobox__match">
                {text.slice(start, end)}
            </mark>
        );
        pos = end;
    });
    if (pos < text.length) {
        parts.push(<Fragment key="tail">{text.slice(pos)}</Fragment>);
    }
    return <>{parts}</>;
}
