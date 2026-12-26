# Official Mendix Combo Box: how it is implemented (source analysis)

Repo: `mendix/web-widgets`, folder `packages/pluggableWidgets/combobox-web`.
Analysed: tag `combobox-web-v2.5.0` (classic "selector class" architecture, downshift ^7.6.2, match-sorter ^6.3.4, min Mendix 10.22.0) as the primary baseline, plus `main` (package version 2.11.1 + Unreleased) for what changed since. Paths are relative to the widget folder and refer to v2.5.0 unless marked `[main]`. Items marked (INFERRED) are my reading, not stated in code or comments.

Important: `main` (2.11.x) is a MobX + brandi rewrite (`src/core/*`, openspec change `combobox-mobx-rewrite`). Behaviour stays the same, but code locations differ. Downshift is still ^7.6.2 on main.

The quoted code snippets are from `mendix/web-widgets`, Copyright Mendix Technology BV, Apache License 2.0. They are here as notes; the widget does not contain them.

---

## 1. Architecture

### Picking a selector (v2.5.0)
`src/helpers/getSelector.ts` is a plain factory keyed on `source`, `optionsSourceType`, association type and selection type:

```ts
if (props.source === "context") {
  if (["enumeration","boolean"].includes(props.optionsSourceType)) return new EnumBooleanSingleSelector();
  else if (props.optionsSourceType === "association")
    return props.attributeAssociation.type === "Reference" ? new AssociationSingleSelector() : new AssociationMultiSelector();
} else if (props.source === "database") {
  return props.optionsSourceDatabaseItemSelection?.type === "Multi"
    ? new DatabaseMultiSelectionSelector() : new DatabaseSingleSelectionSelector();
} else if (props.source === "static") return new StaticSingleSelector();
```

Six selector classes: `AssociationSingleSelector`, `AssociationMultiSelector` (both extend `BaseAssociationSelector`), `DatabaseSingleSelectionSelector`, `DatabaseMultiSelectionSelector`, `EnumBooleanSingleSelector`, `StaticSingleSelector`. Boolean has no own class: it is `EnumBooleanSingleSelector` with `isBoolean = typeof attr.universe?.[0] === "boolean"` (clearable forced false, option to value is `value === "true"`).

`src/hooks/useGetSelector.ts` keeps ONE selector instance in a `useRef` (source never changes at runtime) and calls `selector.updateProps(props)` on EVERY render, so side effects (`ds.setLimit`, `setFilter`, `setSelection`) run inside render. It forces a re-render with `options.onAfterSearchTermChange(() => setInput({}))` (a `useState({})` hack) and attaches the debounced `onChangeFilterInputEvent` as `selector.onFilterInputChange`.

`src/Combobox.tsx`: `selector.status === "unavailable"` renders `<Placeholder/>`, else `SingleSelection` or `MultiSelection` by `selector.type`. `useActionEvents` wires On enter / On leave on focus/blur of the root div (only when `relatedTarget` is outside `currentTarget`).

### Selector contract (`src/helpers/types.ts`)
`SelectorBase`: `status`, `readOnly`, `clearable`, `currentId` (string | string[] | null), `setValue()`, `options: OptionsProvider`, `caption: CaptionsProvider`, `customContentType`, `lazyLoading`, `loadingType`, `validation`, `updateProps()`. `MultiSelector` adds `selectedItemsStyle`, `selectionMethod`, `selectAllButton`, `selectedItemsSorting`, `getOptions()`, `isOptionsSelected()`.

All option ids are STRINGS: for datasource sources `ObjectItem.id` (GUID); static = array index as string; enum/boolean = `value.toString()`. Option to real value goes through `options._optionToValue()` and a per-selector `Map<string, ObjectItem>` (`valuesMap`).

Provider families:
- `OptionsProvider` (`BaseOptionsProvider`, `BaseDatasourceOptionsProvider`, `StaticOptionsProvider`, `EnumBoolOptionsProvider`): list, filtering, paging.
- `CaptionsProvider` (`AssociationSimpleCaptionsProvider`, `DatabaseCaptionsProvider`, `StaticCaptionsProvider`, `EnumAndBooleanSimpleCaptionsProvider`): `get(id)` text, `render(id, placement)` ReactNode (custom content or `<span class="widget-combobox-caption-text">`), `emptyCaption`. Unavailable item gives the literal `"<...>"`.
- `ValuesProvider` (database only, `DatabaseValuesProvider`): option id to value attribute value.

### Shared hooks and components
- Hooks: `useDownshiftSingleSelectProps` (`useCombobox`), `useDownshiftMultiSelectProps` (`useMultipleSelection` + `useCombobox`), `useLazyLoading`, `useMenuStyle` (manual `position: fixed`, debounced 32 ms), `useActionEvents`.
- Components: `ComboboxWrapper` (input container, arrow/spinner, validation alert), `ComboboxMenuWrapper` (menu `<ul>`, header/footer, no-options row, loader), `ComboboxOptionWrapper`, `SingleSelection(+Menu)`, `MultiSelection(+Menu)`, `SelectAllButton`, `Loader` (spinner or skeleton), `Placeholder`.
- Single mode: the `<input>` is empty with `placeholder=" "`; a sibling `InputPlaceholder` div shows the selected caption (so custom content can be the selected value). The input only holds text while the user types.

### `[main]` rewrite
`src/core/`: `Combobox.config.ts` (frozen simple props), `ComboboxGate.ts` / `ValueGate.ts` (Mendix values as MobX observable.ref), `ComboboxCore.ts` (open flag, highlighted index, snapshot, commands enter/leave/open), `ComboboxSetup.service.ts` (host that runs side-effect reactions AFTER React commit), `FilterInputEvent.service.ts`. Selectors are computeds over the gate. `useComboboxBehavior.ts` runs downshift fully controlled. MobX shared via `withSharedLibs`.

---

## 2. Database source

### Properties (`src/Combobox.xml`)
- `source` = context | database | static.
- `optionsSourceDatabaseDataSource` (datasource, isList, required=false).
- `optionsSourceDatabaseItemSelection` (type `selection`, `dataSource` = above, `onChange="onChangeDatabaseEvent"`, types Single + Multi). This is the "listen to widget" mechanism: Mendix selection API (`SelectionSingleValue` / `SelectionMultiValue`), so a grid/list bound to the same datasource via "listen to" sees the selection.
- Caption: `optionsSourceDatabaseCaptionType` (attribute | expression), `optionsSourceDatabaseCaptionAttribute` (attribute String, dataSource = ds, required) or `optionsSourceDatabaseCaptionExpression` (expression String, dataSource = ds, required).
- Group "Store value": `optionsSourceDatabaseValueAttribute` (attribute on the datasource entity; String, Integer, Long, Enum) and `databaseAttributeString` (Target attribute on the context object; String, Integer, Long, Enum; required=false, setLabel). The target prop is named `databaseAttributeString` although it takes Integer/Long/Enum too. v2.5.0 XML order is Value then Target; `[main]` reorders to Target (caption "Target") then Value and adds `onChange="onChangeEvent"` to the attribute props.
- `emptyOptionText` (textTemplate "Placeholder text"): if it is `unavailable`, the whole widget is "unavailable" (placeholder).
- Events: `onChangeDatabaseEvent` (tied to the selection property, fires on init and on selection change; renamed "On selection" in 2.8.0), `onChangeEvent` (generic). 2.8.0 added a true "On change" that fires only on changes (`onChange` XML attribute on the target attribute).

### Extraction and type validation (`src/helpers/Database/utils.ts`)
```ts
const lazyLoading = (props.lazyLoading && props.optionsSourceDatabaseCaptionType !== "expression") ?? false;
...
if (targetAttribute.value instanceof Big && valueSourceAttribute?.type !== "Integer" && ... !== "Long" && ... !== "Enum")
  throw new Error(`Target attribute is of type Number while Value attribute is of type ${valueSourceAttribute?.type}`);
if (typeof targetAttribute.value === "string" && valueSourceAttribute?.type !== "String" && ... !== "Enum")
  throw new Error(`Target attribute is of type String while Value attribute is of type ...`);
```
These are RUNTIME throws, not Studio Pro `check()` errors. They only fire when the target has a non-empty value (INFERRED from the shape of the condition). On `[main]` this is `assertCompatibleTypes`, called lazily from `currentId`.

### Writing a selection (v2.5.0 `DatabaseSingleSelectionSelector.setValue`)
```ts
setValue(objectId: string | null): void {
  const value = this.values.get(objectId) as T;        // value attribute of that item
  this._attr?.setValue(value);                          // target: string or Big
  if (objectId !== (this.selection?.selection?.id ?? ""))
    this.selection?.setSelection(this.options._optionToValue(objectId));  // also sync the selection API
  this.currentId = objectId;
}
```
String vs Integer vs Long vs Enum is purely whatever `ListAttributeValue.get(item).value` returns (`string` for String/Enum, `Big` for Integer/Long). No conversion code. `DatabaseValuesProvider.get(null)` returns `emptyValue?.value`, which is never set, so clearing writes `undefined` (empty).

Multi selection has NO target attribute: `setValue(ids)` maps ids to `ObjectItem`s via `options._optionToValue(id)`, falling back to `selection.selection.find(...)` (items no longer loaded), logs `console.warn("Error setting value: '<id>', not found in options or selection")` for unknown ids, then `selection.setSelection(items[])`. The editor hides the Store value fields when selection type is Multi.

### Resolving the current value back to an option when not loaded
`DatabaseSingleSelectionSelector.updateProps` (every render):
1. Target has a value and `currentId` is null: scan `options.getAll()` for an option whose value-attribute value equals the target value (`_valuesIsEqual`; Big via `.eq`, Date via `getTime`).
2. Nothing loaded yet (`allOptions.length === 0`): `options.loadSelectedValue(targetAttribute.value.toString())`:
```ts
loadSelectedValue(attributeValue: string): void {
  if (this.lazyLoading && this.ds && this.attributeId) {
    this.ds.setFilter(datasourceFilter("containsExact", attributeValue, this.attributeId)); // attributeId = CAPTION attribute id
    this.ds.setLimit(1);
  }
}
```
Quirk (INFERRED from the code): it filters by the CAPTION attribute id using the VALUE string, so it only works when caption attribute equals value attribute (or the stored value equals the caption). With lazy loading and a different value attribute this fails to find the item. `[main]` fixes it: `this.options.loadSelectedValue(value.toString(), valueAttribute?.id)`, triggered only when `id === null && ids.length <= 1 && searchTerm === ""`, with a "bound-value lookup" mode (`selectedValueLookup`) that ends on first search or page request (`endLookup()` resets limit to 100). `[main]` also remembers `boundItem` so the selection stays resolvable when a search drops it from the page.
3. Target empty and `currentId` set: clear `currentId` and `selection.setSelection(undefined)`.
4. `selection.selection === undefined` and a loaded option matches the target: `selection.setSelection(item)` (initial sync).
5. `selection.setKeepSelection?.(() => true)` each update, so the selection survives datasource reload/filter (Mendix 10.21+, changelog 2.4.2).

Caption of an unloaded selected value (v2.5.0): `DatabaseCaptionsProvider.get(null)` returns `overrideCaption` = `targetAttribute.displayValue` when truthy, else `emptyCaption`. So until the item loads, the widget shows the formatted VALUE attribute text, not the real caption. Without a formatter, `get(id)` falls back to `valueAttribute.get(item).displayValue`.

### Single selection without target ("listen to widget")
```ts
export function getReadonly(target, customEditability, customEditabilityExpression): boolean {
    if (target) return target.readOnly;
    if (customEditability === "never") return true;
    if (customEditability === "conditionally") return customEditabilityExpression.value ?? true;  // v2.5.0: INVERTED
    return false;
}
```
v2.5.0 bug: expression true gave readOnly true. `[main]` (2.9.0): readOnly if `target?.readOnly`, or "never", or `"conditionally" && expr.value !== true`. In 2.5.0 `currentId` is only synced from the target, so selection-only mode relied on `currentId` set in `setValue`; `[main]` (Unreleased) derives it from `selection.selection?.id` when there is no target.

### Custom editability (editor)
With a target attribute, `customEditability` and `customEditabilityExpression` are hidden (target's editability applies). Without target, the system `Editability` property is hidden and the custom "Editable: default / never / conditionally" group is shown. Hidden for non-database sources.

---

## 3. Lazy loading and server-side filtering

### Gate
`lazyLoading = props.lazyLoading && captionType !== "expression"` for BOTH association and database. Static and enum/boolean never lazy load (properties hidden in editor). Property default: true.

### Limit management (`src/helpers/LazyLoadProvider.ts`)
Called from every `updateProps`: `lazyLoader.setLimit(lazyLoader.getLimit(ds.limit, readOnly, status, lazyLoading))`.
```ts
getLimit(limit, readOnly, status, lazyLoading) {
  if (status !== "available" || readOnly === true) {
    if (status === "loading" && lazyLoading) return this.limit || 1;
    return 0;                       // read-only or unavailable: load nothing
  }
  if (lazyLoading) { if (limit < this.limit) return this.limit; if (limit > this.limit) this.limit = limit; return limit; }
  return undefined;                 // setLimit(undefined) = load everything
}
```
Read-only comboboxes load ZERO objects, lazy loading loads pages, non-lazy loads everything. `DEFAULT_LIMIT_SIZE = 100` (`helpers/utils.ts`).

### Paging (`BaseDatasourceOptionsProvider`)
```ts
loadMore(): void {
  if (this.ds && this.hasMore) {                          // hasMore = ds.hasMoreItems
    this.ds.setLimit(this.ds.limit + DEFAULT_LIMIT_SIZE); // limit grows by 100, no offset paging
    if (this.lazyLoading) this.loading = true;
  }
}
```
`loading` clears in the next `_updateProps` when `ds.status !== "loading"`. There is NO use of `ds.offset`, `totalCount`, `requestTotalCount`, `ListAttributeValue.filterable` or `ListExpressionValue.filterable` anywhere (grepped v2.5.0 and main: zero hits). They assume the String caption attribute is filterable; a non-filterable (calculated) attribute is an unguarded risk (INFERRED).

### Starting lazy loading (`src/hooks/useLazyLoading.ts`)
```ts
useEffect(() => {
  if (firstLoad === false && isInfinite === true && isOpen === true) { setFirstLoad(true); setPageCallback(); } // loadMore()
}, ...);
useEffect(() => { setFirstLoad(false); }, [readOnly, datasourceFilter]);   // re-arm on filter or read-only change
```
Lazy loading starts when the menu OPENS. Scrolling uses `useInfiniteControl` from `@mendix/widget-plugin-grid/components/InfiniteBody` (`trackScrolling` as `onScroll` on the `<ul>`) and calls `loadMore` near the bottom when `hasMoreItems`. The `<ul>` gets class `widget-combobox-menu-lazy-scroll` when lazy and not empty. The loader is a spinner, or 100 skeleton rows (`DEFAULT_LIMIT_SIZE` skeletons) per `loadingType`.
`[main]`: `ComboboxCore.open()` calls `options.requestFirstPage()` (latched per read-only state and `ds.filter` identity).

### Search text to server filter (`src/helpers/datasourceFilter.ts`)
```ts
export function datasourceFilter(type, search, id) {
  if (type === "none" || !search) return undefined;
  const filters = { contains, startsWith };
  if (type === "containsExact") return filters.contains(attribute(id), literal(search));
  return filters[type](attribute(id), literal(search));   // "contains" (fuzzy label) AND "startsWith"
}
```
Only `contains` and `startsWith` from `mendix/filters/builders`, with `attribute(id)` + `literal(text)`. No `or` / `and`, no multi-attribute search, no tokenisation.

Applied inside `getAll()` (so during render in v2.5.0):
```ts
getAll(): string[] {
  if (this.lazyLoading && this.attributeId) {
    if (this.searchTerm === "") this.ds?.setFilter(undefined);
    else this.ds?.setFilter(datasourceFilter(this.filterType, this.searchTerm, this.attributeId));
    return this.options;                  // server already filtered
  } else return this.getAllWithMatchSorter();   // client side
}
```
Debounce: 2.5.1 added a debounce for datasource filter operations reusing `filterInputDebounceInterval` (default 200 ms); 2.4.3 fixed "failed to reload if user typed too fast on lazy load". `[main]`: `debounce(...)` in the `DatasourceOptionsProvider` constructor (`setFilter` / `abortFilter`), search term changes go through a MobX `reaction` calling `this.setFilter(term === "" ? undefined : datasourceFilter(...))`.

### Caption = expression (fallback)
`attributeId` is only passed when `captionType === "attribute"`; with an expression caption `lazyLoading` is forced false, so the widget loads the ENTIRE list (`setLimit(undefined)`) and filters client side with match-sorter. The editor hides `lazyLoading` and `loadingType` for expression captions. No warning to the modeller. This is the big limitation to beat (expression or multi-attribute search on big lists).

### Other gotchas
- `getAll()` mutates the datasource (`setFilter`) during render from several call sites (menu, downshift items, `isOptionsSelected`), relying on Mendix ignoring unchanged filters (INFERRED). Fixed on `[main]` (reaction after commit).
- The widget overwrites the datasource filter with `setFilter(undefined)` when the search is empty; it owns the datasource property so it does not clash with other widgets (INFERRED).
- Association: `AssociationOptionsProvider._updateProps` adds the reference's current value(s) into `valuesMap`, so captions of selected objects outside the loaded page still resolve (but they are not in the option list unless loaded).
- No total count, so no "x of N", and "no more items" is only `hasMoreItems`.

---

## 4. Filter types (client side = match-sorter)

XML enum `filterType` (default `contains`): `contains` "Contains (fuzzy)", `containsExact` "Contains (exact)", `startsWith` "Starts-with", `none` "None". `getFilterTypeOptions` (`helpers/utils.ts`):
```ts
case "contains":      return {};                                              // default threshold MATCHES: fuzzy subsequence
case "containsExact": return { threshold: matchSorter.rankings.CONTAINS };    // CONTAINS and better
case "startsWith":    return { threshold: matchSorter.rankings.WORD_STARTS_WITH }; // a word starts with, NOT strict prefix
case "none":          return { threshold: matchSorter.rankings.NO_MATCH };    // everything passes
```
`BaseOptionsProvider.getAllWithMatchSorter()`:
```ts
const o: MatchSorterOptions<string> = { keys: [v => this.caption.get(v)], ...getFilterTypeOptions(this.filterType) };
if (this.searchTerm === "") o.sorter = option => option;   // no search: keep original order
return matchSorter(this.options, this.searchTerm || "", o); // searching: results are RE-RANKED by match quality
```
Observations:
- "Fuzzy" is match-sorter's `MATCHES` level (characters in order, case-insensitive, diacritics stripped by default). While searching, results are re-ordered by rank (equal > starts-with > word-starts-with > contains > acronym > fuzzy). With an empty search the datasource order is kept. The static source forces `sorter: option => option` always (no re-ranking), which is inconsistent with datasource sources.
- Client `startsWith` means "any word starts with"; server `startsWith` is a strict prefix. Client `contains` is fuzzy; the server runs a plain `contains`. Results differ between lazy and non-lazy mode.
- `none`: the input is `readOnly` (`readOnly: selector.options.filterType === "none"`) with class `widget-combobox-input-nofilter`; `datasourceFilter` returns undefined.
- Matching is on the caption string only (one key). No highlighting, no min-chars, no max results, no diacritics toggle.
- Editor: `filterType === "none"` and not rowclick hides `noOptionsText`.

---

## 5. Multi-select details

- Sources: association ReferenceSet and database with `Multi` selection. XML group "Multiple-selection (reference set)": `selectionMethod` (checkbox | rowclick), `selectedItemsStyle` (text | boxes "Labels"), `selectAllButton`, `selectAllButtonCaption`; Advanced: `selectedItemsSorting` (caption | none "Default").
- Checkbox mode: each `<li>` has `<Checkbox checked id="${inputId}_${item}"/>` plus a `<label htmlFor>` caption; the whole `<li>` is the downshift click target (the label click is `preventDefault`ed in `CaptionContent`; checkbox appears visual only, INFERRED). Row-click mode: `getOptions()` FILTERS OUT already selected items (`options.getAll().filter(o => !currentId.includes(o))`), so a selected item leaves the menu; selected items are shown as boxes: `if (selectionMethod === "rowclick" || customContentType === "yes") selectedItemsStyle = "boxes"`.
- Text style: no chips; comma-joined captions go into the `InputPlaceholder` div (`getSelectedCaptionsPlaceholder`: returns "" when style is not text, custom content is yes, or rowclick; else `selected.map(caption.get).join(", ")`). Labels style: a `div.widget-combobox-selected-item` per item with `getSelectedItemProps` (downshift chip keyboard nav) and `span.icon.widget-combobox-clear-button role="button"` with `aria-label=removeValueAriaLabel` (a `span` without `tabIndex` or key handler: INFERRED a11y weakness).
- Select all: rendered in the menu header (`menuHeaderContent`), a `ThreeStateCheckBox` (`all | some | none`) plus `<label>` with `selectAllButtonCaption`; the same text is also the aria label. `isOptionsSelected()` derives the state from `options.getAll()` (loaded and filtered only). Click: `all` gives `setSelectedItems([])`, else `setSelectedItems(selector.options.getAll())`. Limitation: with lazy loading it selects only loaded items (page of 100) matching the current search, and it REPLACES the selection (drops selected items hidden by the filter). Disabled when there are 0 items (2.3.1).
- Sorting (`sortSelectedItems`): `caption` uses `localeCompare` on captions, direction from `ds.sortOrder[0][1]` (default asc); `none` keeps selection order.
- Writing: association multi `setValue` does `this._attr.setValue(ids.map(id => options._optionToValue(id)!))` then `executeAction(onChangeEvent)`, i.e. the reference set is replaced with an `ObjectItem[]`; `valuesMap` contains loaded items plus current selection, so unloaded selected items survive. Database multi uses `selection.setSelection(items)`.
- Keyboard: Backspace at caret 0 (or ArrowLeft in boxes mode) moves focus to the last chip (`setActiveIndex(selectedItems.length - 1)`); Space toggles the highlighted option (and `preventDefault`s, so Space is swallowed only while an option is highlighted). After selecting, `isOpen: true`, `inputValue: ""` (menu stays open). `getDropdownProps({ preventKeyAction: isOpen })`: chip navigation only while closed.
- Clear button (multi) sets `[]`.
- Later fixes: 2.10.0 (select-all-text + Backspace persistence; chip removal keeps focus on chips), 2.7.1 (multi keyboard navigation; the official changelog sentence is truncated).

---

## 6. Custom content, footer, static values, boolean

### Custom content
- `optionsSourceAssociationCustomContent` / `optionsSourceDatabaseCustomContent` (type `widgets`, dataSource = that datasource, required) plus `...CustomContentType` enum: `yes` (options and selected value) | `listItem` ("List items only") | `no`. Static: per-row `staticDataSourceCustomContent` (`widgets`) and `staticDataSourceCustomContentType` (without `required="true"`).
- `DatabaseCaptionsProvider.render`: `customContentType === "no" || (placement === "label" && customContentType === "listItem") || value === null` gives plain `CaptionContent`, else `<div className="widget-combobox-caption-custom">{customContent.get(item)}</div>` (`ListWidgetValue.get(objectItem)`).
- Filtering still uses the caption string (Caption stays required); custom content is display only. `selectedItemsStyle` is hidden in the editor when custom content is not `no`.

### Footer
`showFooter` (boolean, default false) + `menuFooterContent` (`widgets`, required=false), rendered as `<div tabIndex={0} class="widget-combobox-menu-footer" onMouseDown={stopPropagation}>` below the `<ul>`, always visible when the menu is open (also on "No options"). 2.4.1 fixed events from footer elements when the input is focused. No header slot (only the internal select-all header). In design-mode preview the menu is forced open when a footer or static custom content exists (`keepMenuOpen`).

### Static source
- `staticAttribute` (String, Enum, Integer, Long, Boolean, DateTime, Decimal) and `optionsSourceStaticDataSource` (type `object`, list: `staticDataSourceValue` expression `returnType assignableTo="../staticAttribute"`, `staticDataSourceCustomContent` widgets, `staticDataSourceCaption` textTemplate).
- Option id = array index string. `updateProps`: `ds.findIndex(o => _valuesIsEqual(o.staticDataSourceValue.value, attr.value))` (Big/Date aware), guard `attr.value !== ""`. `setValue(key)`: `attr.setValue(value?.staticDataSourceValue.value); currentId = key; executeAction(onChangeEvent)`.
- v2.5.0 weaknesses: availability is checked only on `ds[0]` (an empty list would throw, INFERRED), and `currentId` is never reset when the attribute is cleared externally (fixed in Unreleased `[main]`).
- `attributeType` = boolean if `typeof attr.universe?.[0] === "boolean"`, date if `attr.formatter?.type === "datetime"`, else string. `clearable` forced false for boolean values.
- Client filter: match-sorter on `staticDataSourceCaption.value`, the same four modes, never re-ranked.

### Boolean / Enumeration (context)
`EnumBoolOptionsProvider` options = `attr.universe.map(String)`; captions = `attr.formatter.format(value)` (Mendix enumeration captions/translations, boolean true/false captions). `clearable` true for enums (per prop), false for boolean. Editor hides `clearable` for Boolean (and `[main]` also `emptyOptionText`, 2.11.0). `setValue` calls `attr.setValue(_optionToValue(value))` then `executeAction(onChangeEvent)`; boolean `_optionToValue(v) = (v === "true")`.

---

## 7. Accessibility and keyboard

### Libraries
`downshift ^7.6.2` (`useCombobox` for single and the combobox part of multi, `useMultipleSelection` for chips), `match-sorter ^6.3.4`, `classnames`. `[main]` adds `@floating-ui/react` (flip, size, offset; fixes menu jumping in 2.8.2) in place of the hand-rolled `useMenuStyle`.

### Live region
Implemented through downshift's built-in `getA11yStatusMessage` (downshift 7 injects a visually hidden status `div` into `document.body`, `role="status"`, `aria-live="polite"`; INFERRED from downshift behaviour, not in widget code). The widget only supplies strings. Properties (textTemplates with en_US and nl_NL): `a11ySelectedValue` ("Selected value:"), `a11yOptionsAvailable` ("Number of options available:"), `a11yInstructions` ("Use up and down arrow keys to navigate. Press Enter or Space Bar keys to select."). In v2.5.0 `noOptionsText` doubles as `a11yNoOption`; `[main]` 2.11.0 adds `a11yNoOptions` ("No options available.") used when `noOptionsText` is empty. Single-select message:
```ts
const selectedItem = selector.caption.get(selector.currentId);
let message = selectedItem ? (selector.currentId ? `${a11ySelectedValue} ${selectedItem}. ` : "No options selected.") : "";
if (!options.isOpen) return message;
if (!options.resultCount) return a11yNoOption;
message += `${a11yOptionsAvailable} ${options.resultCount}. ${a11yInstructions}`;
```
Multi joins selected captions with "," and repeats "options available" only when the result count changed or nothing is highlighted. Hard-coded English (not translatable): `"No options selected."` and the chip removal message `` `${item} has been removed.` `` (`getA11yRemovalMessage`).

### Other a11y props
- `ariaRequired` (expression, `aria-required` on input), `ariaLabel` (applied only when NO `<label for=id>` exists: `document.querySelector('label[for="..."]')` at render), `clearButtonAriaLabel`, `removeValueAriaLabel`, `selectAllButtonCaption` (text and aria label are one property). `aria-labelledby` only when a label exists (2.4.3). 2.6.1: validation text connected to the control. 2.11.0: arrow icon hidden from AT, empty option not exposed, fallback labels "Clear selection" / "Remove value".
- The no-options row is `<li role="option">` (`NoOptionsPlaceholder`), a non-selectable role=option (INFERRED weakness).
- Menu `<ul>` via `getMenuProps({ onMouseDown: preventDefault+stopPropagation, onClick, onScroll })`; options `<li {...getItemProps}>` with `aria-selected`. The visible caption is a separate div, so screen readers depend on the status message for the selected value (INFERRED).

### Keyboard (v2.5.0 reducers)
- Single: `defaultHighlightedIndex: 0`; `ToggleButtonClick` sets inputValue to the current caption when open, else ""; `InputFocus` clears inputValue and keeps `isOpen` (focus does not open the menu); `Escape` / `FunctionCloseMenu` close and restore the current caption text; `InputBlur` returns the old `state` (no select-on-blur). Backspace on empty input clears the selection when clearable (2.7.1; guarded by `clearable` in 2.7.2). On `[main]`: `if (e.key === "Backspace" && e.currentTarget.value === "") selectItem(null)`.
- Multi: section 5. Arrows, Enter, Escape, Home/End, PageUp/PageDown are downshift defaults.
- `selector.onLeaveEvent = closeMenu` is assigned during render (On leave closes the menu).

### `[main]` `src/hooks/useComboboxBehavior.ts` (518 lines)
The same reducers inside a fully controlled downshift (`isOpen`, `inputValue`, `highlightedIndex`, `selectedItem` from the Core snapshot), chip-removal focus fix (`isChipNavigationPermitted`, `SelectedItemKeyDownNavigationNext`), status messages via `t("a11y...")`.

---

## 8. editorConfig.ts

There is NO `check()` function in `Combobox.editorConfig.ts` (grep for `check` / `Problem` is empty in v2.5.0 and on main). The widget raises no Studio Pro validation errors; required-ness comes only from XML `required="true"`, plus runtime throws such as `'optionsSourceType' type is 'association' but 'attributeAssociation' is not defined.`, `'optionsSourceAssociationCaptionType' type is 'attribute' but 'optionsSourceAssociationCaptionAttribute' is not defined.`, `Source of type '...' is not supported`, and the Number/String target-vs-value mismatch errors.

`getProperties(values, defaultProperties)` rules (v2.5.0; `[main]` deltas noted):

1. `source !== "database"`: hide `customEditability`, `customEditabilityExpression`.
2. `source === "context"`:
   - hide `staticAttribute`, `staticDataSourceCustomContentType`, `optionsSourceStaticDataSource` and all `DATABASE_SOURCE_CONFIG` (caption attr / expr / type, custom content / type, datasource, value attribute, item selection, `databaseAttributeString`, `onChangeDatabaseEvent`).
   - enumeration or boolean: hide `selectedItemsStyle`, `selectionMethod`, `selectAllButton`, `selectAllButtonCaption`, `selectedItemsSorting`, all `ASSOCIATION_SOURCE_CONFIG`, `lazyLoading`, `loadingType`. Boolean also hides `clearable` and `attributeEnumeration` (`[main]` also `emptyOptionText`); enumeration hides `attributeBoolean`.
   - association: hide `attributeEnumeration`, `attributeBoolean`; caption `attribute` hides `optionsSourceAssociationCaptionExpression`, `expression` hides `optionsSourceAssociationCaptionAttribute`, `lazyLoading`, `loadingType`; datasource null hides `optionsSourceAssociationCaptionType`; custom content `no` hides `optionsSourceAssociationCustomContent`, otherwise hides `selectedItemsStyle`; `showFooter === false` hides `menuFooterContent`; `selectAllButton === false` hides `selectAllButtonCaption`.
   - Note: the `showFooter` / `selectAllButton` hiding sits only in the association branch (INFERRED consequence: footer content / select-all caption not hidden for database or static).
3. `source === "database"`: hide `attributeEnumeration`, `attributeBoolean`, `optionsSourceType`, static props, `selectedItemsStyle`, `selectionMethod`, `selectAllButton`, `selectAllButtonCaption`, `onChangeEvent`, all association props. Then: datasource null hides caption type; caption `attribute` hides the expression, `expression` hides the attribute plus lazy loading props; custom content `no` hides custom content, else hides `selectedItemsStyle`; selection `Multi` hides `optionsSourceDatabaseValueAttribute` and `databaseAttributeString`, else hides `selectedItemsSorting`; `databaseAttributeString.length === 0` hides `optionsSourceDatabaseValueAttribute` and the system `Editability`, and hides `customEditabilityExpression` unless `customEditability === "conditionally"`; target set hides `customEditability` and `customEditabilityExpression`. `[main]` hides `onChangeEvent` for database ("Users should use On selection").
   - Consequence (INFERRED, verify in Studio): database multi-select cannot configure labels, select-all or row click in the editor even though `DatabaseMultiSelectionSelector` reads `props.selectedItemsStyle`, `selectionMethod`, `selectAllButton`; it uses the XML defaults.
4. `source === "static"`: hide enum/bool attributes, `optionsSourceType`, `selectedItemsStyle`, `selectionMethod`, `selectAllButton`, `selectAllButtonCaption`, association + database groups, lazy loading props.
5. Global: `staticDataSourceCustomContentType === "no"` calls `hideNestedPropertiesIn(..., "optionsSourceStaticDataSource", index, ["staticDataSourceCustomContent"])` per row; `filterType === "none" && selectionMethod !== "rowclick"` hides `noOptionsText`; `selectionMethod === "rowclick"` hides `selectedItemsStyle`; `lazyLoading === false` hides `loadingType`; `onChangeFilterInputEvent === null` hides `filterInputDebounceInterval` (on `[main]` the debounce property moved to Advanced and is always visible).

### Editor preview
- `getPreview` (structure preview): a RowLayout box (border, read-only background if `readOnly`), text from `getDatasourcePlaceholderText` (caption property text, `[enumeration, attr]`, `[database, attr]`) or `dropzone(...)` for custom content (per static option too), footer dropzone, SVG icon (41x16) as arrow, hidden for read-only text style. Database without target: `readOnly = customEditability === "never"`.
- `preview` (`Combobox.editorPreview.tsx`, design-mode React): renders the REAL `SingleSelection` with fake selectors (`AssociationPreviewSelector`, `DatabasePreviewSelector`, `StaticPreviewSelector`), `keepMenuOpen` with footer or static custom content, `props.menuFooterContent.renderer`.
- `getCustomCaption` returns the placeholder text.

---

## 9. Clever bits and known bugs / limitations worth beating

### Worth copying
1. Read-only loads 0 objects (`setLimit(0)`); lazy limit grows by 100; selected references merged into the options map so unloaded selections still render.
2. `setKeepSelection(() => true)` keeps the selection across datasource reload/filter (Mendix 10.21+).
3. Selection API (`optionsSourceDatabaseItemSelection`) allows use as a master selector for a data view or grid without any stored attribute, with an onChange hook.
4. Caption rendered outside the input: custom content as selected value, `form-control-static` read-only text style.
5. Three-state "Select all", row-click mode removing selected items from the menu, caption sorting of chips.
6. "On filter input change" event with `filterInput` action variable, debounced (default 200 ms), `isExecuting` guard, lets the app drive its own search microflow.
7. `[main]`: floating-ui positioning (flip, size, shrink and scroll), MobX derived state, side effects deferred until after commit.

### Limitations and bugs visible in code (candidates to beat)
- Server filter uses one caption String attribute only and only `contains` / `startsWith`: no `or`, no multi-attribute, no tokens, no diacritic-insensitive or fuzzy server-side search. An expression caption silently disables lazy loading and loads the whole table.
- Client and server filter semantics differ (fuzzy vs contains; word-start vs prefix; re-ranking only client side; static never re-ranked).
- No `filterable` check on the attribute, no `requestTotalCount` / total counter, no "load more" button (scroll only), limit growth by 100 without offset paging, 100 skeleton rows rendered while loading, no virtualisation.
- `loadSelectedValue` filters by the caption attribute with the value string (v2.5.0; fixed on main).
- Select all only selects loaded and filtered items and replaces the selection.
- Inverted editability expression until 2.9.0; database "On change" fired on init until 2.8.0.
- Side effects in render (`setFilter`, `setLimit`, `setSelection`, `selector.onLeaveEvent = closeMenu`), addressed by the MobX rewrite.
- Hard-coded English strings ("No options selected.", "{item} has been removed."), `"<...>"` for unavailable captions.
- No match highlighting, no grouping, no create-new or free text, no min-characters option, no recent/pinned items.
- Layout: `known_issues.md` lists six open layout bugs on main (long value truncation, Auto-fit / Auto-fill column resizing when the value changes or typing starts, 15ch min width overflow in narrow parents and WCAG 1.4.10 reflow at 320px, custom content without wrapping widening columns).
- Editor: no `check()`, so no design-time errors for missing caption or target/value type mismatch; database multi hides label/select-all/rowclick settings (INFERRED).
- a11y: remove-chip `span role="button"` without tabindex/key handling; `role="option"` no-options row; label detection by `document.querySelector` at render.

### CHANGELOG, most recent entries (`CHANGELOG.md` on main)
- Unreleased: static-values combobox kept previous selection after the attribute was cleared by a flow (fixed); database source without target showed no value when shown again (fixed).
- 2.11.1 (2026-12-10): long selected value no longer widens the combobox (ellipsis restored).
- 2.11.0 (2026-12-01): "No options available" a11y status message; Placeholder hidden for Boolean; scroll performance with many comboboxes; arrow icon not announced and no empty option for screen readers; spaces-only "No options text" fix; fallback aria labels for clear/remove buttons.
- 2.10.0 (2026-09-21): multi: select-all-text + Backspace now persists; chip removal keeps focus on chips; more reliable On change.
- 2.9.0 (2026-07-24): custom editability (never/conditionally) was ignored/inverted: fixed (breaking for apps that inverted the expression).
- 2.8.2 (2026-07-17): menu jumping above/below; 1px width in flex center; crash on "On filter input change" with new string behaviour; stable menu position that shrinks and scrolls.
- 2.8.1 (2026-04-30): database mode did not refresh when the attribute changed externally.
- 2.8.0 (2026-03-09): new database "On change" (changes only); old one renamed "On selection".
- 2.7.2 (2026-01-28): filter input invisible in some cases; Backspace cleared even if not Clearable.
- 2.7.1 (2026-01-26): single-select filter input disabled in some cases; Backspace clears single selection; multi keyboard navigation.
- 2.7.0 (2026-01-14): single selection with custom content improved (caption in normal flow, nowrap: root of the later layout issues).
- 2.6.2 (2025-10-29): RTL layout fix. 2.6.1: validation connected for screen readers. 2.6.0: debounce moved to Advanced tab.
- 2.5.1 (2025-09-19): auto-fit width fix; unnecessary filtering fix; lazy load on initial load fix; debounce for datasource filter.
- 2.5.0 (2025-08-12): "On change filter input" event with `filterInput` variable.
- 2.4.x (2025-05 to 07): footer events; selection reset during search (10.21+); aria-label option; fast typing + lazy load fix; custom editability for database without target (breaking).

---

## Files read
v2.5.0: `src/Combobox.xml`, `Combobox.tsx`, `Combobox.editorConfig.ts`, `Combobox.editorPreview.tsx`, `helpers/{getSelector,types,utils,datasourceFilter,BaseOptionsProvider,BaseDatasourceOptionsProvider,LazyLoadProvider}.ts`, `helpers/Database/*`, `helpers/Association/*`, `helpers/Static/*`, `helpers/EnumBool/*`, `hooks/*`, `components/*`.
main: `CHANGELOG.md`, `known_issues.md`, `openspec/changes/combobox-mobx-rewrite/proposal.md`, `src/helpers/DatasourceOptionsProvider.ts`, `helpers/Database/{BaseDatabaseSelector,DatabaseSingleSelectionSelector,DatabaseMultiSelectionSelector,utils}.ts`, `hooks/useComboboxBehavior.ts` (partial), XML and editorConfig diffs vs 2.5.0.
Local copies (read-only): a local scratch folder (w250, not in the repo) (v2.5.0 worktree) and `...\scratchpad\web-widgets` (main, sparse).
Not covered: SCSS details, e2e specs, unit tests; I did not read `FuzzyComboBox/src/EnhancedComboBox.*` (the brief only asked for the official widget analysis).
