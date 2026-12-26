import type { Big } from "big.js";
import { ObjectItem } from "mendix";
import * as filterBuilders from "mendix/filters/builders";
import { ReactElement, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EnhancedComboBoxContainerProps } from "../typings/EnhancedComboBoxProps";
import { ComboOption, EnhancedComboBoxUI } from "./components/EnhancedComboBoxUI";
import { FilterBuilders, SearchableAttribute } from "./data/buildFilter";
import { buildStaticOptions, staticSelectedId } from "./data/staticValues";
import { useServerSearch } from "./data/useServerSearch";
import { targetKind, typeMismatchMessage, valueKey } from "./data/valueTypes";
import "./ui/EnhancedComboBox.scss";

/** Reads a caption. An error while reading gives an empty text, so one bad row cannot break the list. */
function safeCaption(read: () => string | undefined): string {
    try {
        return read() ?? "";
    } catch {
        return "";
    }
}

interface CachedValue {
    id: string;
    caption: string;
    content?: ReactNode;
}

const DEFAULT_MORE_RESULTS = "Showing the best [count] matches. Keep typing to narrow down.";

/**
 * Connects the Mendix properties to the combo box. It reads the options and the value from the chosen source and
 * writes the new value back. The drawing and the keyboard are in components/EnhancedComboBoxUI.tsx.
 */
export function EnhancedComboBox(props: EnhancedComboBoxContainerProps): ReactElement {
    const {
        source,
        reference,
        optionsSource,
        itemSelection,
        captionType,
        optionCaptionAttribute,
        optionCaption,
        optionSearchText,
        enumAttribute,
        targetAttribute,
        valueAttribute,
        maxLoaded,
        maxResults,
        fuzziness,
        highlightMatches,
        clearable,
        placeholder,
        noResultsText,
        readOnlyStyle,
        onEnterAction,
        onLeaveAction,
        ariaRequired,
        ariaLabel,
        clearButtonAriaLabel,
        a11ySelectedValue,
        a11yOptionsAvailable,
        a11yInstructions,
        loadingText,
        moreResultsText,
        showFooter,
        menuFooterContent,
        customEditability,
        customEditabilityExpression,
        selectionMethod,
        selectedItemsStyle,
        selectAllButton,
        selectAllButtonCaption,
        selectedItemsSorting,
        removeValueAriaLabel,
        a11yNoOptionsSelected,
        booleanAttribute,
        staticAttribute,
        customContent,
        loadingType,
        a11yNoOptions,
        onFilterInputAction
    } = props;
    const filterType = props.filterType ?? "fuzzy";
    const customContentType = props.customContentType ?? "no";
    const staticValues = props.staticValues;
    const isBoolean = source === "boolean";
    const isStatic = source === "static";
    const isAssociation = source === "association";
    const isDatabase = source === "database";
    const usesList = isAssociation || isDatabase;
    const items: readonly ObjectItem[] | undefined = usesList ? optionsSource?.items : undefined;
    // Multiple selection: a reference set, or a database source with a Multi selection (no target attribute).
    const multiReference = isAssociation && reference?.type === "ReferenceSet" ? reference : undefined;
    const multiSelection = isDatabase && itemSelection?.type === "Multi" ? itemSelection : undefined;
    const multi = !!multiReference || !!multiSelection;
    const singleReference = isAssociation && reference?.type !== "ReferenceSet" ? reference : undefined;
    const singleSelection = isDatabase && itemSelection?.type !== "Multi" ? itemSelection : undefined;
    const selectedObject = singleReference?.value;
    const selectedObjects: readonly ObjectItem[] = useMemo(
        () => multiReference?.value ?? multiSelection?.selection ?? [],
        [multiReference?.value, multiSelection?.selection]
    );
    const useAttributeCaption = captionType === "attribute";
    const captionConfigured = useAttributeCaption ? !!optionCaptionAttribute : !!optionCaption;

    // Custom content of a selectable object (list item, and the selected value with "Yes"). Never throws.
    const contentOf = useCallback(
        (item: ObjectItem): ReactNode | undefined => {
            if (customContentType === "no" || !customContent) {
                return undefined;
            }
            try {
                return customContent.get(item) ?? undefined;
            } catch {
                return undefined;
            }
        },
        [customContentType, customContent]
    );

    // Static source: options come from the configured rows; the id is derived from the value.
    const staticOptions = useMemo(
        () =>
            isStatic
                ? buildStaticOptions(
                      (staticValues ?? []).map(row => ({
                          value: row.staticValue?.value,
                          caption: row.staticCaption?.value ?? "",
                          content: customContentType !== "no" ? row.staticCustomContent : undefined
                      }))
                  )
                : [],
        [isStatic, staticValues, customContentType]
    );

    const captionOf = useCallback(
        (item: ObjectItem): string =>
            useAttributeCaption
                ? safeCaption(() => optionCaptionAttribute?.get(item).value)
                : safeCaption(() => optionCaption?.get(item).value),
        [useAttributeCaption, optionCaptionAttribute, optionCaption]
    );

    // Server search attributes: the configured ones, or the caption attribute when none are configured.
    const searchAttributes: SearchableAttribute[] = useMemo(() => {
        const list: SearchableAttribute[] = [];
        for (const entry of props.searchAttributes ?? []) {
            if (entry.attribute) {
                list.push(entry.attribute);
            }
        }
        if (list.length === 0 && useAttributeCaption && optionCaptionAttribute) {
            list.push(optionCaptionAttribute);
        }
        return list;
    }, [props.searchAttributes, useAttributeCaption, optionCaptionAttribute]);

    // Database source: value of the target attribute and the caption cached for it.
    const hasTarget = isDatabase && !multiSelection && !!targetAttribute;
    // An empty String target (new object) counts as "no value" everywhere.
    const rawTarget: string | Big | undefined = hasTarget ? targetAttribute?.value : undefined;
    const targetValue: string | Big | undefined = rawTarget === "" ? undefined : rawTarget;
    const targetKey = valueKey(targetValue);
    const [cache, setCache] = useState<Record<string, CachedValue>>({});

    const foundInItems = findByValue();
    // Remember the caption per value, so the input keeps showing it after the list is gone or filtered.
    if (foundInItems && targetKey !== undefined) {
        const known = cache[targetKey];
        if (!known || known.id !== foundInItems.id || known.caption !== foundInItems.caption) {
            setCache(c => ({ ...c, [targetKey]: foundInItems }));
        }
    }
    function findByValue(): CachedValue | undefined {
        if (!hasTarget || !valueAttribute || targetKey === undefined || !items) {
            return undefined;
        }
        for (const item of items) {
            if (valueKey(valueAttribute.get(item).value) === targetKey) {
                return { id: item.id, caption: captionOf(item) };
            }
        }
        return undefined;
    }
    const cached = targetKey !== undefined ? foundInItems ?? cache[targetKey] : undefined;

    const mismatch =
        hasTarget && valueAttribute && targetAttribute
            ? typeMismatchMessage(valueAttribute.type, targetKind(targetAttribute))
            : undefined;
    const [writeError, setWriteError] = useState<string | undefined>(undefined);

    // True when all the properties that the source needs are set.
    const configured = isAssociation
        ? !!reference && !!optionsSource && captionConfigured
        : isDatabase
        ? !!optionsSource && captionConfigured && (hasTarget ? !!valueAttribute : !!itemSelection)
        : isBoolean
        ? !!booleanAttribute
        : isStatic
        ? !!staticAttribute
        : !!enumAttribute;

    // Each source has its own place that says if the value may change.
    let editable = true;
    if (isAssociation) {
        editable = !reference?.readOnly;
    } else if (isDatabase) {
        if (hasTarget) {
            editable = !targetAttribute?.readOnly;
        } else if (customEditability === "never") {
            editable = false;
        } else if (customEditability === "conditionally") {
            editable = customEditabilityExpression?.value === true;
        }
    } else if (isBoolean) {
        editable = !booleanAttribute?.readOnly;
    } else if (isStatic) {
        editable = !staticAttribute?.readOnly;
    } else {
        editable = !enumAttribute?.readOnly;
    }
    const readOnly = !configured || !editable;

    // The current value is not in the loaded rows: ask the server for its caption.
    const lookup =
        isDatabase && hasTarget && valueAttribute?.filterable && targetValue !== undefined && !cached
            ? { attributeId: valueAttribute.id as string, value: targetValue }
            : undefined;
    const search = useServerSearch({
        builders: filterBuilders as unknown as FilterBuilders,
        ds: usesList ? optionsSource : undefined,
        kind: isAssociation ? "association" : isDatabase ? "database" : "none",
        readOnly: readOnly && (isAssociation || isDatabase),
        loadingMode: props.loadingMode,
        maxLoaded,
        pageSize: props.pageSize > 0 ? props.pageSize : 100,
        debounceMs: props.filterDebounce >= 0 ? props.filterDebounce : 200,
        tokenLength: props.serverTokenLength >= 0 ? props.serverTokenLength : 3,
        diacriticVariants: props.diacriticVariants !== false,
        searchAttributes,
        filterType,
        lookup
    });

    // Mendix drops selected objects that leave the loaded rows. This tells it to keep them.
    const keepSelection = useRef(false);
    useEffect(() => {
        if (itemSelection && !keepSelection.current) {
            keepSelection.current = true;
            itemSelection.setKeepSelection?.(() => true);
        }
    }, [itemSelection]);

    const selectedItem = isDatabase && !hasTarget ? singleSelection?.selection ?? undefined : undefined;

    // Multiple selection: the selected objects with their captions, also those outside the loaded rows.
    const selectedItems: ComboOption[] = useMemo(
        () =>
            multi && captionConfigured ? selectedObjects.map(item => ({ id: item.id, caption: captionOf(item) })) : [],
        [multi, captionConfigured, selectedObjects, captionOf]
    );

    // The options in one simple form, the same for every source.
    const options: ComboOption[] = useMemo(() => {
        if (usesList) {
            if (!captionConfigured) {
                return [];
            }
            const list: ComboOption[] = (items ?? []).map(item => ({
                id: item.id,
                caption: captionOf(item),
                searchText: optionSearchText
                    ? safeCaption(() => optionSearchText.get(item).value) || undefined
                    : undefined,
                content: contentOf(item)
            }));
            // The selected object may lie beyond the loaded rows; keep it displayable.
            const extra: CachedValue | undefined = multi
                ? undefined
                : selectedObject
                ? { id: selectedObject.id, caption: captionOf(selectedObject), content: contentOf(selectedObject) }
                : selectedItem
                ? { id: selectedItem.id, caption: captionOf(selectedItem) }
                : cached;
            if (extra && extra.caption && !list.some(o => o.id === extra.id)) {
                list.push({ id: extra.id, caption: extra.caption, content: extra.content });
            }
            return list;
        }
        if (isStatic) {
            return staticOptions.map(o => ({ id: o.id, caption: o.caption, content: o.content }));
        }
        if (isBoolean) {
            if (!booleanAttribute) {
                return [];
            }
            const keys: readonly unknown[] = booleanAttribute.universe ?? [true, false];
            return keys.map(key => ({ id: String(key), caption: booleanAttribute.formatter.format(key as boolean) }));
        }
        const universe = enumAttribute?.universe;
        if (!enumAttribute || !universe) {
            return [];
        }
        return universe.map(key => ({ id: String(key), caption: enumAttribute.formatter.format(key) }));
    }, [
        usesList,
        items,
        captionConfigured,
        captionOf,
        optionSearchText,
        multi,
        selectedObject,
        selectedItem,
        cached,
        enumAttribute,
        contentOf,
        isStatic,
        staticOptions,
        isBoolean,
        booleanAttribute
    ]);

    // Single selection: writes the chosen option to the source. Undefined clears the value.
    const onSelect = useCallback(
        (id: string | undefined): void => {
            if (isAssociation) {
                if (!singleReference || singleReference.readOnly) {
                    return;
                }
                const reference = singleReference;
                if (id === undefined) {
                    reference.setValue(undefined);
                } else {
                    const item =
                        items?.find(i => i.id === id) ?? (selectedObject?.id === id ? selectedObject : undefined);
                    if (item) {
                        reference.setValue(item);
                    }
                }
            } else if (isDatabase) {
                if (readOnly) {
                    return;
                }
                const item = id === undefined ? undefined : items?.find(i => i.id === id) ?? selectedItem;
                if (id !== undefined && (!item || item.id !== id)) {
                    return;
                }
                if (targetAttribute && valueAttribute) {
                    if (mismatch) {
                        return;
                    }
                    const value = item ? valueAttribute.get(item).value : undefined;
                    if (
                        value !== undefined &&
                        targetAttribute.universe &&
                        !targetAttribute.universe.some(u => String(u) === String(value))
                    ) {
                        setWriteError(
                            `Enhanced Combo Box: value "${String(value)}" does not exist in the target enumeration.`
                        );
                        return;
                    }
                    setWriteError(undefined);
                    targetAttribute.setValue(value);
                    singleSelection?.setSelection(item);
                } else if (singleSelection) {
                    singleSelection.setSelection(item);
                }
            } else if (isBoolean) {
                if (booleanAttribute && !booleanAttribute.readOnly) {
                    booleanAttribute.setValue(id === undefined ? undefined : id === "true");
                }
            } else if (isStatic) {
                if (staticAttribute && !staticAttribute.readOnly) {
                    const option = id === undefined ? undefined : staticOptions.find(o => o.id === id);
                    if (id === undefined || option) {
                        staticAttribute.setValue(option?.value as never);
                    }
                }
            } else if (enumAttribute && !enumAttribute.readOnly) {
                enumAttribute.setValue(id === undefined ? undefined : id);
            }
        },
        [
            isAssociation,
            isDatabase,
            singleReference,
            items,
            selectedObject,
            selectedItem,
            enumAttribute,
            targetAttribute,
            valueAttribute,
            singleSelection,
            mismatch,
            readOnly,
            isBoolean,
            booleanAttribute,
            isStatic,
            staticAttribute,
            staticOptions
        ]
    );

    // Multiple selection: writes the whole new selection. Selected objects outside the loaded rows are kept
    // because they are resolved from the current value, not only from the loaded rows.
    const onSelectionChange = useCallback(
        (ids: string[]): void => {
            if (readOnly) {
                return;
            }
            const known = new Map<string, ObjectItem>();
            for (const item of items ?? []) {
                known.set(item.id, item);
            }
            for (const item of selectedObjects) {
                known.set(item.id, item);
            }
            const next: ObjectItem[] = [];
            for (const id of ids) {
                const item = known.get(id);
                if (item) {
                    next.push(item);
                }
            }
            if (multiReference) {
                multiReference.setValue(next);
            } else if (multiSelection) {
                multiSelection.setSelection(next);
            }
        },
        [readOnly, items, selectedObjects, multiReference, multiSelection]
    );

    const onEnter = useCallback((): void => {
        if (onEnterAction?.canExecute) {
            onEnterAction.execute();
        }
    }, [onEnterAction]);
    const onLeave = useCallback((): void => {
        if (onLeaveAction?.canExecute) {
            onLeaveAction.execute();
        }
    }, [onLeaveAction]);

    // What is selected now, and the validation message to show.
    let selectedId: string | undefined;
    let selectedCaption: string | undefined;
    let validationMessage: string | undefined;
    if (isAssociation) {
        selectedId = selectedObject?.id;
        validationMessage = reference?.validation || undefined;
    } else if (isDatabase) {
        if (hasTarget) {
            selectedId = cached ? cached.id : targetKey !== undefined ? `value:${targetKey}` : undefined;
            selectedCaption = cached ? undefined : targetAttribute?.displayValue || undefined;
            validationMessage = mismatch || writeError || targetAttribute?.validation || undefined;
        } else {
            selectedId = selectedItem?.id;
        }
    } else if (isBoolean) {
        selectedId = booleanAttribute?.value !== undefined ? String(booleanAttribute.value) : undefined;
        validationMessage = booleanAttribute?.validation || undefined;
    } else if (isStatic) {
        // Derived from the attribute on every render, so clearing it from outside updates the widget.
        selectedId = staticSelectedId(staticOptions, staticAttribute?.value);
        validationMessage = staticAttribute?.validation || undefined;
    } else {
        selectedId = enumAttribute?.value !== undefined ? String(enumAttribute.value) : undefined;
        validationMessage = enumAttribute?.validation || undefined;
    }

    // Boolean values cannot be cleared (the official widget does the same).
    const booleanValues = isBoolean || (isStatic && !!staticAttribute?.universe?.some(u => typeof u === "boolean"));

    // Filter input action: runs with the typed text after the search delay. Never on mount; clearing the text
    // (also when the list closes) runs it once with an empty text.
    const filterDebounce = props.filterDebounce >= 0 ? props.filterDebounce : 200;
    const filterAction = useRef(onFilterInputAction);
    useEffect(() => {
        filterAction.current = onFilterInputAction;
    });
    const [typedText, setTypedText] = useState("");
    const sentText = useRef("");
    useEffect(() => {
        if (typedText === sentText.current) {
            return;
        }
        const run = (): void => {
            sentText.current = typedText;
            const action = filterAction.current;
            if (action?.canExecute) {
                action.execute({ filterInput: typedText });
            }
        };
        if (filterDebounce <= 0) {
            run();
            return;
        }
        const timer = setTimeout(run, filterDebounce);
        return () => clearTimeout(timer);
    }, [typedText, filterDebounce]);
    const onSearchQuery = search.onQueryChange;
    const onQueryChange = useCallback(
        (query: string): void => {
            onSearchQuery(query);
            setTypedText(query);
        },
        [onSearchQuery]
    );

    const moreResults = search.moreResults ? moreResultsText?.value ?? DEFAULT_MORE_RESULTS : undefined;

    return (
        <EnhancedComboBoxUI
            options={options}
            selectedId={selectedId}
            selectedCaption={selectedCaption}
            onSelect={onSelect}
            placeholder={placeholder?.value ?? ""}
            noResultsText={noResultsText?.value ?? "No results"}
            readOnly={readOnly}
            loading={search.loading}
            maxResults={maxResults > 0 ? maxResults : 50}
            highlightMatches={highlightMatches}
            clearable={clearable && !booleanValues}
            filterType={filterType}
            customContentSelected={customContentType === "yes"}
            loadingType={loadingType ?? "spinner"}
            a11yNoOptions={a11yNoOptions?.value ?? "No options available."}
            fuzziness={fuzziness}
            inputId={props.id}
            validationMessage={validationMessage}
            readOnlyStyle={readOnlyStyle}
            onEnter={onEnter}
            onLeave={onLeave}
            ariaRequired={ariaRequired?.value === true}
            ariaLabel={ariaLabel?.value || undefined}
            clearButtonAriaLabel={clearButtonAriaLabel?.value || "Clear selection"}
            a11ySelectedValue={a11ySelectedValue?.value ?? "Selected value:"}
            a11yOptionsAvailable={a11yOptionsAvailable?.value ?? "Number of options available:"}
            a11yInstructions={
                a11yInstructions?.value ?? "Use up and down arrow keys to navigate. Press Enter to select."
            }
            multiple={multi}
            selectedItems={selectedItems}
            onSelectionChange={onSelectionChange}
            selectionMethod={selectionMethod ?? "checkbox"}
            selectedItemsStyle={selectedItemsStyle ?? "text"}
            selectAllButton={selectAllButton === true}
            selectAllButtonCaption={selectAllButtonCaption?.value ?? "Select all"}
            selectedItemsSorting={selectedItemsSorting ?? "none"}
            removeValueAriaLabel={removeValueAriaLabel?.value ?? "Remove value"}
            a11yNoOptionsSelected={a11yNoOptionsSelected?.value ?? "No options selected."}
            loadingText={loadingText?.value ?? "Loading..."}
            footer={showFooter ? menuFooterContent : undefined}
            onOpenChange={search.onOpenChange}
            onQueryChange={onQueryChange}
            onScrollEnd={search.loadMore}
            pagedBrowsing={search.paging}
            moreResultsText={moreResults}
        />
    );
}
