/**
 * This file was generated from RelatedListLoader.xml
 * WARNING: All changes made to this file will be overwritten
 * @author Mendix Widgets Framework Team
 */
import {
    ListActionValue,
    ListAttributeValue,
    ListExpressionValue,
    ListReferenceSetValue,
    ListReferenceValue,
    ListValue
} from "mendix";
import { Big } from "big.js";
import { CSSProperties } from "react";

export type LinkTypeEnum = "association" | "attribute";

export type CaptionTypeEnum = "attribute" | "expression";

export type SortDirectionEnum = "asc" | "desc";

export interface RelatedListLoaderContainerProps {
    name: string;
    class: string;
    style?: CSSProperties;
    tabIndex?: number;
    childSource: ListValue;
    loaderName: string;
    linkType: LinkTypeEnum;
    parentAssociation?: ListReferenceValue | ListReferenceSetValue;
    parentOptions?: ListValue;
    maxParents: number;
    parentKey?: ListAttributeValue<string | Big>;
    captionType: CaptionTypeEnum;
    captionAttribute?: ListAttributeValue<string | Big | Date | boolean>;
    captionExpression?: ListExpressionValue<string>;
    onItemClick?: ListActionValue;
    maxChildren: number;
    debounce: number;
    sortAttribute?: ListAttributeValue<string | Big | Date | boolean>;
    sortDirection: SortDirectionEnum;
    showStatus: boolean;
}

export interface RelatedListLoaderPreviewProps {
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
    childSource: {} | { caption: string } | { type: string } | null;
    loaderName: string;
    linkType: LinkTypeEnum;
    parentAssociation: string;
    parentOptions: {} | { caption: string } | { type: string } | null;
    maxParents: number | null;
    parentKey: string;
    captionType: CaptionTypeEnum;
    captionAttribute: string;
    captionExpression: string;
    onItemClick: {} | null;
    maxChildren: number | null;
    debounce: number | null;
    sortAttribute: string;
    sortDirection: SortDirectionEnum;
    showStatus: boolean;
}
