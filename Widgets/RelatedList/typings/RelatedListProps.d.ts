/**
 * This file was generated from RelatedList.xml
 * WARNING: All changes made to this file will be overwritten
 * @author Mendix Widgets Framework Team
 */
import { DynamicValue, ObjectItem } from "mendix";
import { CSSProperties } from "react";

export type DisplayEnum = "text" | "labels";

export type LabelStyleEnum = "default" | "primary" | "success" | "info" | "warning" | "danger";

export interface RelatedListContainerProps {
    name: string;
    class: string;
    style?: CSSProperties;
    tabIndex?: number;
    loaderName: string;
    rowObject?: DynamicValue<ObjectItem>;
    rowKey?: DynamicValue<string>;
    display: DisplayEnum;
    separator: string;
    labelStyle: LabelStyleEnum;
    maxItems: number;
    moreText: string;
    emptyText?: DynamicValue<string>;
    ariaLabel?: DynamicValue<string>;
    loaderWait: number;
}

export interface RelatedListPreviewProps {
    /**
     * @deprecated Deprecated since version 9.18.0. Please use class property instead.
     */
    className: string;
    class: string;
    style: string;
    styleObject?: CSSProperties;
    readOnly: boolean;
    renderMode: "design" | "xray" | "structure";
    translate: (text: string) => string;
    loaderName: string;
    rowObject: {} | { caption: string } | { type: string } | null;
    rowKey: string;
    display: DisplayEnum;
    separator: string;
    labelStyle: LabelStyleEnum;
    maxItems: number | null;
    moreText: string;
    emptyText: string;
    ariaLabel: string;
    loaderWait: number | null;
}
