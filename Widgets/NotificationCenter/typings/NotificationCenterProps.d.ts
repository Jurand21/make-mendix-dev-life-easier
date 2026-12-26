/**
 * This file was generated from NotificationCenter.xml
 * WARNING: All changes made to this file will be overwritten
 * @author Mendix Widgets Framework Team
 */
import { ActionValue, DynamicValue, ListActionValue, ListAttributeValue, ListValue } from "mendix";
import { CSSProperties } from "react";

export type ListPositionEnum = "belowLeft" | "belowRight" | "aboveLeft" | "aboveRight";

export type ToastPositionEnum = "topRight" | "topCenter" | "topLeft" | "bottomRight" | "bottomCenter" | "bottomLeft";

export interface NotificationCenterContainerProps {
    name: string;
    class: string;
    style?: CSSProperties;
    tabIndex?: number;
    notifications: ListValue;
    titleAttribute: ListAttributeValue<string>;
    messageAttribute?: ListAttributeValue<string>;
    typeAttribute?: ListAttributeValue<string>;
    readAttribute: ListAttributeValue<boolean>;
    dateAttribute: ListAttributeValue<Date>;
    refreshSeconds: number;
    visibleItems: number;
    maxItems: number;
    listWidth: number;
    listMaxHeight: number;
    listPosition: ListPositionEnum;
    showToasts: boolean;
    toastPosition: ToastPositionEnum;
    toastOffset: number;
    maxToasts: number;
    toastSeconds: number;
    onItemClick?: ListActionValue;
    onMarkAllRead?: ActionValue;
    closeOnClick: boolean;
    headerText?: DynamicValue<string>;
    emptyText?: DynamicValue<string>;
    markAllText?: DynamicValue<string>;
    unreadText?: DynamicValue<string>;
    closeText?: DynamicValue<string>;
}

export interface NotificationCenterPreviewProps {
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
    notifications: {} | { caption: string } | { type: string } | null;
    titleAttribute: string;
    messageAttribute: string;
    typeAttribute: string;
    readAttribute: string;
    dateAttribute: string;
    refreshSeconds: number | null;
    visibleItems: number | null;
    maxItems: number | null;
    listWidth: number | null;
    listMaxHeight: number | null;
    listPosition: ListPositionEnum;
    showToasts: boolean;
    toastPosition: ToastPositionEnum;
    toastOffset: number | null;
    maxToasts: number | null;
    toastSeconds: number | null;
    onItemClick: {} | null;
    onMarkAllRead: {} | null;
    closeOnClick: boolean;
    headerText: string;
    emptyText: string;
    markAllText: string;
    unreadText: string;
    closeText: string;
}
