/**
 * This file was generated from EnhancedComboBox.xml
 * WARNING: All changes made to this file will be overwritten
 * @author Mendix Widgets Framework Team
 */
import {
    ActionValue,
    DynamicValue,
    EditableValue,
    ListAttributeValue,
    ListExpressionValue,
    ListValue,
    ListWidgetValue,
    Option,
    ReferenceSetValue,
    ReferenceValue,
    SelectionMultiValue,
    SelectionSingleValue
} from "mendix";
import { ComponentType, ReactNode } from "react";
import { Big } from "big.js";

export type SourceEnum = "association" | "enumeration" | "database" | "boolean" | "static";

export interface StaticValuesType {
    staticValue?: DynamicValue<string | Big | boolean | Date>;
    staticCaption: DynamicValue<string>;
    staticCustomContent?: ReactNode;
}

export type CaptionTypeEnum = "attribute" | "expression";

export type CustomContentTypeEnum = "yes" | "listItem" | "no";

export type SelectionMethodEnum = "checkbox" | "rowclick";

export type SelectedItemsStyleEnum = "text" | "boxes";

export type CustomEditabilityEnum = "default" | "never" | "conditionally";

export type ReadOnlyStyleEnum = "bordered" | "text";

export type FilterTypeEnum = "fuzzy" | "contains" | "startsWith" | "none";

export type FuzzinessEnum = "strict" | "normal" | "loose";

export interface SearchAttributesType {
    attribute?: ListAttributeValue<string>;
}

export type LoadingModeEnum = "auto" | "client" | "server";

export type LoadingTypeEnum = "spinner" | "skeleton";

export type SelectedItemsSortingEnum = "caption" | "none";

export interface StaticValuesPreviewType {
    staticValue: string;
    staticCaption: string;
    staticCustomContent: { widgetCount: number; renderer: ComponentType<{ children: ReactNode; caption?: string }> };
}

export interface SearchAttributesPreviewType {
    attribute: string;
}

export interface EnhancedComboBoxContainerProps {
    name: string;
    tabIndex?: number;
    id: string;
    source: SourceEnum;
    reference?: ReferenceValue | ReferenceSetValue;
    optionsSource?: ListValue;
    itemSelection?: SelectionSingleValue | SelectionMultiValue;
    enumAttribute?: EditableValue<string>;
    booleanAttribute?: EditableValue<boolean>;
    staticAttribute?: EditableValue<string | Big | boolean | Date>;
    staticValues: StaticValuesType[];
    captionType: CaptionTypeEnum;
    optionCaptionAttribute?: ListAttributeValue<string>;
    optionCaption?: ListExpressionValue<string>;
    customContentType: CustomContentTypeEnum;
    customContent?: ListWidgetValue;
    targetAttribute?: EditableValue<string | Big>;
    valueAttribute?: ListAttributeValue<string | Big>;
    placeholder?: DynamicValue<string>;
    noResultsText?: DynamicValue<string>;
    clearable: boolean;
    showFooter: boolean;
    menuFooterContent?: ReactNode;
    selectionMethod: SelectionMethodEnum;
    selectedItemsStyle: SelectedItemsStyleEnum;
    selectAllButton: boolean;
    selectAllButtonCaption?: DynamicValue<string>;
    customEditability: CustomEditabilityEnum;
    customEditabilityExpression: DynamicValue<boolean>;
    readOnlyStyle: ReadOnlyStyleEnum;
    filterType: FilterTypeEnum;
    fuzziness: FuzzinessEnum;
    optionSearchText?: ListExpressionValue<string>;
    highlightMatches: boolean;
    maxResults: number;
    searchAttributes: SearchAttributesType[];
    serverTokenLength: number;
    diacriticVariants: boolean;
    filterDebounce: number;
    onEnterAction?: ActionValue;
    onLeaveAction?: ActionValue;
    onFilterInputAction?: ActionValue<{ filterInput: Option<string> }>;
    ariaRequired: DynamicValue<boolean>;
    ariaLabel?: DynamicValue<string>;
    clearButtonAriaLabel?: DynamicValue<string>;
    removeValueAriaLabel?: DynamicValue<string>;
    a11ySelectedValue?: DynamicValue<string>;
    a11yOptionsAvailable?: DynamicValue<string>;
    a11yNoOptions?: DynamicValue<string>;
    a11yNoOptionsSelected?: DynamicValue<string>;
    a11yInstructions?: DynamicValue<string>;
    loadingMode: LoadingModeEnum;
    maxLoaded: number;
    pageSize: number;
    loadingType: LoadingTypeEnum;
    selectedItemsSorting: SelectedItemsSortingEnum;
    loadingText?: DynamicValue<string>;
    moreResultsText?: DynamicValue<string>;
}

export interface EnhancedComboBoxPreviewProps {
    readOnly: boolean;
    renderMode: "design" | "xray" | "structure";
    translate: (text: string) => string;
    source: SourceEnum;
    reference: string;
    optionsSource: {} | { caption: string } | { type: string } | null;
    itemSelection: "Single" | "Multi" | "None";
    enumAttribute: string;
    booleanAttribute: string;
    staticAttribute: string;
    staticValues: StaticValuesPreviewType[];
    captionType: CaptionTypeEnum;
    optionCaptionAttribute: string;
    optionCaption: string;
    customContentType: CustomContentTypeEnum;
    customContent: { widgetCount: number; renderer: ComponentType<{ children: ReactNode; caption?: string }> };
    targetAttribute: string;
    valueAttribute: string;
    placeholder: string;
    noResultsText: string;
    clearable: boolean;
    showFooter: boolean;
    menuFooterContent: { widgetCount: number; renderer: ComponentType<{ children: ReactNode; caption?: string }> };
    selectionMethod: SelectionMethodEnum;
    selectedItemsStyle: SelectedItemsStyleEnum;
    selectAllButton: boolean;
    selectAllButtonCaption: string;
    customEditability: CustomEditabilityEnum;
    customEditabilityExpression: string;
    readOnlyStyle: ReadOnlyStyleEnum;
    filterType: FilterTypeEnum;
    fuzziness: FuzzinessEnum;
    optionSearchText: string;
    highlightMatches: boolean;
    maxResults: number | null;
    searchAttributes: SearchAttributesPreviewType[];
    serverTokenLength: number | null;
    diacriticVariants: boolean;
    filterDebounce: number | null;
    onChangeAction: {} | null;
    onSelectionAction: {} | null;
    onEnterAction: {} | null;
    onLeaveAction: {} | null;
    onFilterInputAction: {} | null;
    ariaRequired: string;
    ariaLabel: string;
    clearButtonAriaLabel: string;
    removeValueAriaLabel: string;
    a11ySelectedValue: string;
    a11yOptionsAvailable: string;
    a11yNoOptions: string;
    a11yNoOptionsSelected: string;
    a11yInstructions: string;
    loadingMode: LoadingModeEnum;
    maxLoaded: number | null;
    pageSize: number | null;
    loadingType: LoadingTypeEnum;
    selectedItemsSorting: SelectedItemsSortingEnum;
    loadingText: string;
    moreResultsText: string;
}
