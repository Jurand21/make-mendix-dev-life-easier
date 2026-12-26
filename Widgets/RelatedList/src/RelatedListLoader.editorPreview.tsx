import { ReactElement } from "react";
import { RelatedListLoaderPreviewProps } from "../typings/RelatedListLoaderProps";
import { previewLabel } from "./RelatedListLoader.editorConfig";

/** What Design mode shows: a box with the loader name, because the loader is invisible in the app. */
export function preview(props: RelatedListLoaderPreviewProps): ReactElement {
    return (
        <div className="related-list-loader-status" style={{ border: "1px dashed #c4c9d1", padding: 4 }}>
            {previewLabel(props)}
        </div>
    );
}

export function getPreviewCss(): string {
    return require("./ui/RelatedList.scss");
}
