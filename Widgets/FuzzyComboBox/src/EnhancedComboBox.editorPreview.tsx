import { ReactElement } from "react";
import { EnhancedComboBoxPreviewProps } from "../typings/EnhancedComboBoxProps";
import { previewInfo } from "./EnhancedComboBox.editorConfig";

/** What Design mode shows: a disabled input, an info line and the footer drop zone. */
export function preview(props: EnhancedComboBoxPreviewProps): ReactElement {
    const Footer = props.menuFooterContent?.renderer;
    const info = previewInfo(props);
    return (
        <div className="enhanced-combobox">
            <div className="enhanced-combobox__control">
                <input
                    type="text"
                    className="enhanced-combobox__input form-control"
                    disabled
                    placeholder={props.placeholder?.trim() || "Search..."}
                />
            </div>
            {info && <div className="enhanced-combobox__preview-info">{info}</div>}
            {props.showFooter && Footer && (
                <Footer caption="Footer content">
                    <div className="enhanced-combobox__footer" />
                </Footer>
            )}
        </div>
    );
}

export function getPreviewCss(): string {
    return require("./ui/EnhancedComboBox.scss");
}
