import classNames from "classnames";
import {
    ChangeEvent,
    KeyboardEvent,
    MouseEvent,
    UIEvent,
    ReactElement,
    ReactNode,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState
} from "react";
import { fuzzyMatch, FuzzinessLevel, Range } from "../fuzzy/fuzzyMatch";
import { plainMatch } from "../fuzzy/plainMatch";
import { rank, rankPlain } from "../fuzzy/rank";
import { Highlight } from "./Highlight";

export interface ComboOption {
    id: string;
    caption: string;
    searchText?: string;
    /** Custom content shown instead of the caption (list item, and selected value with `customContentSelected`). */
    content?: ReactNode;
}

export type UIFilterType = "fuzzy" | "contains" | "startsWith" | "none";

export interface EnhancedComboBoxUIProps {
    options: ComboOption[];
    selectedId?: string;
    onSelect: (id: string | undefined) => void;
    placeholder?: string;
    noResultsText?: string;
    readOnly?: boolean;
    loading?: boolean;
    maxResults?: number;
    highlightMatches?: boolean;
    clearable?: boolean;
    fuzziness?: FuzzinessLevel;
    inputId?: string;
    ariaLabelledBy?: string;
    validationMessage?: string;
    className?: string;
    /** "bordered" renders a read-only input, "text" renders the caption as plain text. */
    readOnlyStyle?: "bordered" | "text";
    onEnter?: () => void;
    onLeave?: () => void;
    ariaRequired?: boolean;
    ariaLabel?: string;
    clearButtonAriaLabel?: string;
    loadingText?: string;
    a11ySelectedValue?: string;
    a11yOptionsAvailable?: string;
    a11yInstructions?: string;
    /** Content rendered below the options inside the open popup. */
    footer?: ReactNode;
    /** Caption of the selected value when it is not (or not yet) among `options`, e.g. outside the loaded page. */
    selectedCaption?: string;
    /** Called when the list opens or closes. */
    onOpenChange?: (open: boolean) => void;
    /** Called with the text the user is typing ("" when not typing or when the list closes). */
    onQueryChange?: (query: string) => void;
    /** Called when the list is scrolled to the end (server paging). */
    onScrollEnd?: () => void;
    /**
     * Hint shown below the rows, for example "Showing the best [count] matches." `[count]` is replaced by the number of rows
     * shown. Used when the server has more matches than are loaded.
     */
    moreResultsText?: string;
    /**
     * Options are loaded page by page and the query is empty: show every received option (not only `maxResults`),
     * so scrolling to the end can load the next page. Options are still fuzzy-ranked when the user types.
     */
    pagedBrowsing?: boolean;
    /**
     * How typed text is matched. "fuzzy" (default) ranks with typo tolerance, "contains" and "startsWith" keep the
     * original order and match the whole query case- and diacritic-insensitively, "none" is a plain dropdown: the input
     * is read-only and the list opens on click, arrow keys, Enter and Space.
     */
    filterType?: UIFilterType;
    /** Single selection: show the custom content of the selected option in the control while the user is not typing. */
    customContentSelected?: boolean;
    /** What the list shows while loading: a spinner row with the loading text, or at most 5 skeleton rows. */
    loadingType?: "spinner" | "skeleton";
    /** Live region text when the list is open and has no options. */
    a11yNoOptions?: string;
    /** Called with the time (ms) it took to rank the options for the current query. Used by the demo. */
    onRanked?: (ms: number) => void;
    /** Multiple selection: `selectedItems` and `onSelectionChange` are used instead of `selectedId` and `onSelect`. */
    multiple?: boolean;
    /** Multiple selection: every selected item with its caption, also those that are not (or not yet) among `options`. */
    selectedItems?: ComboOption[];
    /** Multiple selection: called with the ids of the new selection (current selection order, new ids appended). */
    onSelectionChange?: (ids: string[]) => void;
    /** Multiple selection: "checkbox" keeps selected options in the list, "rowclick" hides them and forces labels. */
    selectionMethod?: "checkbox" | "rowclick";
    /** Multiple selection: "text" shows the captions in the input, "boxes" shows labels with remove buttons. */
    selectedItemsStyle?: "text" | "boxes";
    /** Multiple selection: show the select all button above the options. */
    selectAllButton?: boolean;
    selectAllButtonCaption?: string;
    /** Multiple selection: "caption" sorts the selected items alphabetically, "none" keeps the given order. */
    selectedItemsSorting?: "caption" | "none";
    /** Multiple selection: accessible name of a label remove button, the caption is appended. */
    removeValueAriaLabel?: string;
    /** Multiple selection: live region text when nothing is selected. */
    a11yNoOptionsSelected?: string;
}

interface Row {
    option: ComboOption;
    ranges: Range[];
}

export function EnhancedComboBoxUI(props: EnhancedComboBoxUIProps): ReactElement {
    const {
        options,
        selectedId,
        onSelect,
        placeholder,
        noResultsText = "No results",
        readOnly = false,
        loading = false,
        maxResults = 50,
        highlightMatches = true,
        clearable = true,
        fuzziness = "normal",
        ariaLabelledBy,
        validationMessage,
        className,
        onRanked,
        readOnlyStyle = "bordered",
        onEnter,
        onLeave,
        ariaRequired,
        ariaLabel,
        clearButtonAriaLabel = "Clear selection",
        loadingText = "Loading...",
        a11ySelectedValue = "Selected value:",
        a11yOptionsAvailable = "Number of options available:",
        a11yInstructions = "Use up and down arrow keys to navigate. Press Enter to select.",
        footer,
        selectedCaption: selectedCaptionProp,
        onOpenChange,
        onQueryChange,
        onScrollEnd,
        moreResultsText,
        pagedBrowsing = false,
        multiple = false,
        selectedItems: selectedItemsProp,
        onSelectionChange,
        selectionMethod = "checkbox",
        selectedItemsStyle = "text",
        selectAllButton = false,
        selectAllButtonCaption = "Select all",
        selectedItemsSorting = "none",
        removeValueAriaLabel = "Remove value",
        a11yNoOptionsSelected = "No options selected.",
        filterType = "fuzzy",
        customContentSelected = false,
        loadingType = "spinner",
        a11yNoOptions = "No options available."
    } = props;
    const noFilter = filterType === "none";
    const rowClick = multiple && selectionMethod === "rowclick";
    const asLabels = multiple && (selectedItemsStyle === "boxes" || rowClick);
    const generatedId = useId();
    const inputId = props.inputId ?? `enhanced-${generatedId.replace(/:/g, "")}`;
    const listId = `${inputId}-listbox`;
    const validationId = `${inputId}-validation`;

    const [open, setOpen] = useState(false);
    const [typing, setTyping] = useState(false);
    const [query, setQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const rootRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const chipFocus = useRef<number | undefined>(undefined);
    const chipRefs = useRef<Array<HTMLButtonElement | null>>([]);

    const selectedItems = useMemo(() => (multiple ? selectedItemsProp ?? [] : []), [multiple, selectedItemsProp]);
    const selectedKey = selectedItems.map(i => i.id).join("\u0000");
    const selectedSet = useMemo(() => new Set(selectedItems.map(i => i.id)), [selectedKey]); // eslint-disable-line react-hooks/exhaustive-deps
    // Selected items in display order (sorted by caption when asked, otherwise the order of the association).
    const displayedSelected = useMemo(
        () =>
            selectedItemsSorting === "caption"
                ? [...selectedItems].sort((a, b) => a.caption.localeCompare(b.caption))
                : selectedItems,
        [selectedItems, selectedItemsSorting]
    );
    const selected = useMemo(() => options.find(o => o.id === selectedId), [options, selectedId]);
    const selectedCaption = multiple
        ? displayedSelected.map(i => i.caption).join(", ")
        : selected?.caption ?? selectedCaptionProp ?? "";
    const hasContent = (o: ComboOption | undefined): boolean => o?.content !== undefined && o.content !== null;
    // Custom content of the selected option replaces the text in the control (the input keeps the caption as its value).
    const selectedContent =
        !multiple && customContentSelected && !typing && hasContent(selected) ? selected?.content : undefined;
    const hasSelection = multiple ? selectedItems.length > 0 : selectedId !== undefined;
    const inputValue = typing ? query : asLabels ? "" : selectedCaption;
    const activeQuery = typing ? query : "";

    const rankMs = useRef(0);
    const rankedSelectedKey = rowClick ? selectedKey : "";
    const needAll = multiple && selectAllButton;
    const { rows, matchedIds } = useMemo((): { rows: Row[]; matchedIds: string[] } => {
        const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
        // Row click: selected options leave the list (they are shown as labels).
        const pool = rowClick ? options.filter(o => !selectedSet.has(o.id)) : options;
        // Without a filter the user cannot type to reach the options after Max results, so all of them are shown.
        const limit =
            (pagedBrowsing || noFilter) && activeQuery.trim() === "" ? Math.max(maxResults, pool.length) : maxResults;
        const textOf = (o: ComboOption): string =>
            o.searchText !== undefined && o.searchText !== "" ? o.searchText : o.caption;
        // Select all works on every match, not only on the rendered rows.
        const cap = needAll ? Math.max(limit, pool.length) : limit;
        const rankedAll =
            filterType === "contains" || filterType === "startsWith"
                ? rankPlain(activeQuery, pool, textOf, filterType, cap)
                : rank(activeQuery, pool, textOf, fuzziness, cap);
        const ranked = rankedAll.length > limit ? rankedAll.slice(0, limit) : rankedAll;
        const result = ranked.map(r => {
            let ranges: Range[] = r.ranges;
            if (activeQuery.trim() !== "" && r.item.searchText) {
                // Ranges refer to the search text; highlight the caption only if it matches on its own.
                ranges =
                    (filterType === "contains" || filterType === "startsWith"
                        ? plainMatch(activeQuery, r.item.caption, filterType)
                        : fuzzyMatch(activeQuery, r.item.caption, fuzziness)
                    )?.ranges ?? [];
            }
            return { option: r.item, ranges };
        });
        rankMs.current = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
        return { rows: result, matchedIds: needAll ? rankedAll.map(r => r.item.id) : [] };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [options, activeQuery, filterType, fuzziness, maxResults, pagedBrowsing, rowClick, needAll, rankedSelectedKey]);

    useEffect(() => {
        onRanked?.(rankMs.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rows]);

    const isOpen = open && !readOnly;

    useEffect(() => {
        onOpenChange?.(isOpen);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    useEffect(() => {
        onQueryChange?.(isOpen ? activeQuery : "");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, activeQuery]);
    const active = rows.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), rows.length - 1);
    const optionDomId = (i: number): string => `${inputId}-option-${i}`;

    useEffect(() => {
        if (!isOpen || active < 0) {
            return;
        }
        const el = document.getElementById(optionDomId(active));
        if (el && typeof el.scrollIntoView === "function") {
            el.scrollIntoView({ block: "nearest" });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, active, inputId]);

    useEffect(() => {
        if (!isOpen) {
            return;
        }
        const onDocMouseDown = (e: Event): void => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
                close();
            }
        };
        document.addEventListener("mousedown", onDocMouseDown);
        return () => document.removeEventListener("mousedown", onDocMouseDown);
    });

    function close(): void {
        setOpen(false);
        setTyping(false);
        setQuery("");
    }

    function openList(): void {
        if (readOnly) {
            return;
        }
        if (!open) {
            const selectedRow = typing ? -1 : rows.findIndex(r => r.option.id === selectedId);
            setActiveIndex(selectedRow >= 0 ? selectedRow : 0);
        }
        setOpen(true);
    }

    function choose(index: number): void {
        const row = rows[index];
        if (!row) {
            return;
        }
        if (multiple) {
            toggle(row.option.id);
            if (typing) {
                // The typed text is done: show the whole list again and stay on the toggled option.
                setTyping(false);
                setQuery("");
                setActiveIndex(
                    rowClick
                        ? 0
                        : Math.max(
                              0,
                              options.findIndex(o => o.id === row.option.id)
                          )
                );
            }
            return;
        }
        onSelect(row.option.id);
        close();
    }

    function setIds(ids: string[]): void {
        onSelectionChange?.(ids);
    }

    function toggle(id: string): void {
        const ids = selectedItems.map(i => i.id);
        setIds(selectedSet.has(id) ? ids.filter(x => x !== id) : [...ids, id]);
    }

    const allMatchedSelected = !rowClick && matchedIds.length > 0 && matchedIds.every(id => selectedSet.has(id));

    function toggleAll(): void {
        const ids = selectedItems.map(i => i.id);
        if (allMatchedSelected) {
            const matched = new Set(matchedIds);
            setIds(ids.filter(id => !matched.has(id)));
        } else {
            setIds([...ids, ...matchedIds.filter(id => !selectedSet.has(id))]);
        }
    }

    function removeChip(index: number, viaKeyboard: boolean): void {
        const item = displayedSelected[index];
        if (!item) {
            return;
        }
        chipFocus.current =
            viaKeyboard && displayedSelected.length > 1 ? Math.min(index, displayedSelected.length - 2) : -1;
        setIds(selectedItems.filter(i => i.id !== item.id).map(i => i.id));
    }

    useEffect(() => {
        const target = chipFocus.current;
        if (target === undefined) {
            return;
        }
        chipFocus.current = undefined;
        if (target >= 0 && chipRefs.current[target]) {
            chipRefs.current[target]?.focus();
        } else {
            inputRef.current?.focus();
        }
    }, [selectedKey]);

    // Text style: keep the whole text selected after a toggle, so typing replaces it instead of appending.
    useEffect(() => {
        if (multiple && !asLabels && !typing && document.activeElement === inputRef.current) {
            inputRef.current?.select();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedKey]);

    function move(delta: number): void {
        if (rows.length === 0) {
            return;
        }
        setActiveIndex((active + delta + rows.length) % rows.length);
    }

    function onChange(e: ChangeEvent<HTMLInputElement>): void {
        if (noFilter) {
            return;
        }
        let value = e.target.value;
        if (multiple && !typing && !asLabels && selectedCaption && value.startsWith(selectedCaption)) {
            // Typing after the selected captions: only the new text is the query.
            value = value.slice(selectedCaption.length);
        }
        setQuery(value);
        setTyping(true);
        setActiveIndex(0);
        setOpen(true);
    }

    function onKeyDown(e: KeyboardEvent<HTMLInputElement>): void {
        if (readOnly) {
            return;
        }
        switch (e.key) {
            case "ArrowDown":
                e.preventDefault();
                if (!isOpen) {
                    openList();
                } else {
                    move(1);
                }
                break;
            case "ArrowUp":
                e.preventDefault();
                if (!isOpen) {
                    openList();
                } else {
                    move(-1);
                }
                break;
            case "Home":
                if (isOpen && rows.length > 0) {
                    e.preventDefault();
                    setActiveIndex(0);
                }
                break;
            case "End":
                if (isOpen && rows.length > 0) {
                    e.preventDefault();
                    setActiveIndex(rows.length - 1);
                }
                break;
            case "Enter":
                if (isOpen) {
                    e.preventDefault();
                    if (active >= 0) {
                        choose(active);
                    }
                } else if (noFilter) {
                    e.preventDefault();
                    openList();
                }
                break;
            case " ":
                // Multiple selection: Space toggles the active option, but only while no text is typed, so
                // spaces inside a multi-word query keep working. Without a filter there is no text to type.
                if (noFilter || (multiple && activeQuery === "")) {
                    e.preventDefault();
                    if (!isOpen) {
                        openList();
                    } else if (active >= 0) {
                        choose(active);
                    }
                }
                break;
            case "Backspace":
                // Multiple selection: Backspace in an empty input removes the last selected item.
                if (multiple && activeQuery === "" && displayedSelected.length > 0) {
                    e.preventDefault();
                    removeChip(displayedSelected.length - 1, false);
                } else {
                    clearSingleByKey(e);
                }
                break;
            case "Delete":
                clearSingleByKey(e);
                break;
            case "a":
            case "A":
                if (multiple && selectAllButton && isOpen && activeQuery === "" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    toggleAll();
                }
                break;
            case "Escape":
                // Only consume Escape while the list is open, so a Mendix pop-up page is not closed at the
                // same time. With the list closed, Escape is left to the page (it never clears the value).
                if (isOpen) {
                    e.preventDefault();
                    e.stopPropagation();
                    close();
                }
                break;
            case "Tab":
                close();
                break;
            default:
                break;
        }
    }

    // Single selection: Backspace or Delete in an empty input clears the value (the clear button is not in the
    // tab order). Without a filter there is no text to delete, so the key clears the value at once.
    function clearSingleByKey(e: KeyboardEvent<HTMLInputElement>): void {
        // A held key (auto-repeat) that just emptied the text must not go on and clear the value.
        if (e.repeat || multiple || !showClear || !(noFilter || (typing && query === ""))) {
            return;
        }
        e.preventDefault();
        onSelect(undefined);
        close();
    }

    function selectAllIfIdle(el: HTMLInputElement): void {
        if (!typing && !noFilter) {
            el.select();
        }
    }

    function onListScroll(e: UIEvent<HTMLUListElement>): void {
        const el = e.currentTarget;
        if (onScrollEnd && el.scrollTop + el.clientHeight >= el.scrollHeight - 8) {
            onScrollEnd();
        }
    }

    const showClear = clearable && !readOnly && hasSelection;
    const preventBlur = (e: MouseEvent): void => e.preventDefault();
    const liveText = isOpen
        ? [
              multiple
                  ? selectedItems.length > 0
                      ? `${a11ySelectedValue} ${selectedCaption}.`
                      : a11yNoOptionsSelected
                  : selectedId !== undefined && selectedCaption
                  ? `${a11ySelectedValue} ${selectedCaption}.`
                  : "",
              !loading && rows.length === 0 ? a11yNoOptions : `${a11yOptionsAvailable} ${loading ? 0 : rows.length}.`,
              a11yInstructions
          ]
              .filter(Boolean)
              .join(" ")
        : "";

    // Loading rows: a spinner with the loading text, or skeleton rows (at most 5) with the text for screen readers only.
    function renderLoading(skeletonRows: number): ReactElement {
        if (loadingType !== "skeleton") {
            return (
                <li className="enhanced-combobox__empty enhanced-combobox__loading" role="presentation">
                    <span className="enhanced-combobox__spinner" aria-hidden="true" />
                    {loadingText}
                </li>
            );
        }
        const count = Math.min(5, Math.max(1, skeletonRows));
        return (
            <>
                <li className="enhanced-combobox__sr-only" role="presentation">
                    {loadingText}
                </li>
                {Array.from({ length: count }, (_, i) => (
                    <li
                        key={`skeleton-${i}`}
                        className="enhanced-combobox__skeleton"
                        role="presentation"
                        aria-hidden="true"
                    >
                        {multiple && !rowClick && <span className="enhanced-combobox__skeleton-box" />}
                        <span className="enhanced-combobox__skeleton-bar" />
                    </li>
                ))}
            </>
        );
    }

    if (readOnly && readOnlyStyle === "text") {
        return (
            <div ref={rootRef} className={classNames("enhanced-combobox", className)}>
                <span id={inputId} className="enhanced-combobox__text form-control-static">
                    {selectedContent !== undefined ? (
                        <span className="enhanced-combobox__custom-content">{selectedContent}</span>
                    ) : (
                        selectedCaption
                    )}
                </span>
            </div>
        );
    }

    return (
        <div
            ref={rootRef}
            className={classNames("enhanced-combobox", className, { "enhanced-combobox--open": isOpen })}
        >
            <div
                className={classNames("enhanced-combobox__control", {
                    "enhanced-combobox__control--labels": asLabels
                })}
            >
                {asLabels &&
                    displayedSelected.map((item, i) => (
                        <span key={item.id} className="enhanced-combobox__chip">
                            <span className="enhanced-combobox__chip-text">{item.caption}</span>
                            {!readOnly && (
                                <button
                                    type="button"
                                    className="enhanced-combobox__chip-remove"
                                    ref={el => {
                                        chipRefs.current[i] = el;
                                    }}
                                    aria-label={`${removeValueAriaLabel} ${item.caption}`}
                                    onMouseDown={preventBlur}
                                    onClick={e => removeChip(i, e.detail === 0)}
                                >
                                    {"\u00d7"}
                                </button>
                            )}
                        </span>
                    ))}
                {readOnly ? (
                    <input
                        id={inputId}
                        ref={inputRef}
                        type="text"
                        className={classNames("enhanced-combobox__input form-control", {
                            "enhanced-combobox__input--hidden": selectedContent !== undefined
                        })}
                        value={asLabels ? "" : selectedCaption}
                        readOnly
                        aria-labelledby={ariaLabelledBy}
                        aria-label={ariaLabel || undefined}
                        aria-required={ariaRequired ? true : undefined}
                        placeholder={asLabels && hasSelection ? undefined : placeholder}
                    />
                ) : (
                    <input
                        id={inputId}
                        ref={inputRef}
                        type="text"
                        className={classNames("enhanced-combobox__input form-control", {
                            "enhanced-combobox__input--nofilter": noFilter,
                            "enhanced-combobox__input--hidden": selectedContent !== undefined
                        })}
                        role="combobox"
                        readOnly={noFilter}
                        aria-autocomplete={noFilter ? "none" : "list"}
                        aria-expanded={isOpen}
                        aria-controls={listId}
                        aria-activedescendant={isOpen && active >= 0 ? optionDomId(active) : undefined}
                        aria-labelledby={ariaLabelledBy}
                        aria-label={ariaLabel || undefined}
                        aria-required={ariaRequired ? true : undefined}
                        aria-invalid={validationMessage ? true : undefined}
                        aria-describedby={validationMessage ? validationId : undefined}
                        autoComplete="off"
                        placeholder={asLabels && hasSelection ? undefined : placeholder}
                        value={inputValue}
                        onChange={onChange}
                        onKeyDown={onKeyDown}
                        onClick={e => {
                            selectAllIfIdle(e.currentTarget);
                            if (noFilter && isOpen) {
                                close();
                            } else {
                                openList();
                            }
                        }}
                        onFocus={e => {
                            selectAllIfIdle(e.currentTarget);
                            onEnter?.();
                        }}
                        onBlur={() => {
                            close();
                            onLeave?.();
                        }}
                    />
                )}
                {selectedContent !== undefined && (
                    <div className="enhanced-combobox__selected-content" aria-hidden="true">
                        {selectedContent}
                    </div>
                )}
                {showClear && (
                    <button
                        type="button"
                        className="enhanced-combobox__clear"
                        aria-label={clearButtonAriaLabel}
                        tabIndex={-1}
                        onMouseDown={preventBlur}
                        onClick={() => {
                            if (multiple) {
                                setIds([]);
                            } else {
                                onSelect(undefined);
                            }
                            close();
                            inputRef.current?.focus();
                        }}
                    >
                        {"\u00d7"}
                    </button>
                )}
            </div>
            {isOpen && (
                <div className="enhanced-combobox__popup">
                    {multiple && selectAllButton && (
                        <button
                            type="button"
                            className="enhanced-combobox__select-all"
                            aria-pressed={allMatchedSelected}
                            disabled={matchedIds.length === 0}
                            tabIndex={-1}
                            onMouseDown={preventBlur}
                            onClick={toggleAll}
                        >
                            {!rowClick && (
                                <span
                                    className={classNames("enhanced-combobox__checkbox", {
                                        "enhanced-combobox__checkbox--checked": allMatchedSelected
                                    })}
                                    aria-hidden="true"
                                />
                            )}
                            <span>{`${selectAllButtonCaption} (${matchedIds.length})`}</span>
                        </button>
                    )}
                    <ul
                        id={listId}
                        className="enhanced-combobox__list"
                        role="listbox"
                        aria-multiselectable={multiple ? true : undefined}
                        aria-labelledby={ariaLabelledBy}
                        aria-busy={loading || undefined}
                        onScroll={onListScroll}
                    >
                        {rows.length === 0 ? (
                            loading ? (
                                renderLoading(5)
                            ) : (
                                <li className="enhanced-combobox__empty" role="presentation">
                                    {noResultsText}
                                </li>
                            )
                        ) : (
                            rows.map((row, i) => (
                                <li
                                    key={row.option.id}
                                    id={optionDomId(i)}
                                    role="option"
                                    aria-label={hasContent(row.option) ? row.option.caption : undefined}
                                    aria-selected={
                                        multiple ? selectedSet.has(row.option.id) : row.option.id === selectedId
                                    }
                                    className={classNames("enhanced-combobox__option", {
                                        "enhanced-combobox__option--active": i === active,
                                        "enhanced-combobox__option--multi": multiple && !rowClick,
                                        "enhanced-combobox__option--selected": multiple
                                            ? selectedSet.has(row.option.id)
                                            : row.option.id === selectedId
                                    })}
                                    onMouseDown={preventBlur}
                                    onMouseMove={() => i !== active && setActiveIndex(i)}
                                    onClick={() => choose(i)}
                                >
                                    {multiple && !rowClick && (
                                        <span
                                            className={classNames("enhanced-combobox__checkbox", {
                                                "enhanced-combobox__checkbox--checked": selectedSet.has(row.option.id)
                                            })}
                                            aria-hidden="true"
                                        />
                                    )}
                                    {hasContent(row.option) ? (
                                        <div className="enhanced-combobox__custom-content">{row.option.content}</div>
                                    ) : (
                                        <span className="enhanced-combobox__option-text">
                                            {highlightMatches ? (
                                                <Highlight text={row.option.caption} ranges={row.ranges} />
                                            ) : (
                                                row.option.caption
                                            )}
                                        </span>
                                    )}
                                </li>
                            ))
                        )}
                        {loading && rows.length > 0 && renderLoading(2)}
                    </ul>
                    {moreResultsText && !loading && rows.length > 0 && (
                        <div className="enhanced-combobox__hint" role="presentation">
                            {moreResultsText.replace("[count]", String(rows.length))}
                        </div>
                    )}
                    {footer && (
                        <div className="enhanced-combobox__footer" onMouseDown={preventBlur} onClick={() => close()}>
                            {footer}
                        </div>
                    )}
                </div>
            )}
            <div className="enhanced-combobox__sr-only" role="status" aria-live="polite" aria-atomic="true">
                {liveText}
            </div>
            {validationMessage && (
                <div id={validationId} className="alert alert-danger mx-validation-message" role="alert">
                    {validationMessage}
                </div>
            )}
        </div>
    );
}
