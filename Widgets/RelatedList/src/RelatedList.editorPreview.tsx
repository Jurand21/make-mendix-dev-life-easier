import { ReactElement } from "react";
import { RelatedListPreviewProps } from "../typings/RelatedListProps";
import { RelatedListView } from "./components/RelatedListView";

/** What Design mode shows: the real view with sample items. */
export function preview(props: RelatedListPreviewProps): ReactElement {
    return (
        <RelatedListView
            state={{
                kind: "ready",
                items: [
                    { id: "1", caption: "Item one" },
                    { id: "2", caption: "Item two" },
                    { id: "3", caption: "Item three" }
                ]
            }}
            display={props.display}
            separator={props.separator}
            labelStyle={props.labelStyle}
            maxItems={props.maxItems ?? 0}
            moreText={props.moreText}
            ariaLabel={undefined}
        />
    );
}

export function getPreviewCss(): string {
    return require("./ui/RelatedList.scss");
}
