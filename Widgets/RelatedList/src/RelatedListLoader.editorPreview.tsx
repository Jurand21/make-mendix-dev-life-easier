import { ReactElement } from "react";
import { RelatedListLoaderPreviewProps } from "../typings/RelatedListLoaderProps";
import { previewLabel } from "./RelatedListLoader.editorConfig";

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
