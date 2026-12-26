# Enhanced Combo Box v2: specification

Status: draft, 16.12.2026.

Inputs:
- `docs/research/official-combobox-options.md`: every property of the official Combo Box 2.5.0.
- `docs/research/official-combobox-source.md`: how the official code works (tag combobox-web-v2.5.0 and main 2.11.1).

Goal: cover every option of the official widget and do better where it is weak. The work is split into phases. **Phases 1 to 4 are done (16.12.2026).**

## Where the official widget is weak, and what we do instead

| Official 2.5.0 | Enhanced Combo Box |
| --- | --- |
| Server search uses one caption attribute only, with no AND/OR. | Server search over **several attributes** (`searchAttributes`): AND across words, OR across attributes. |
| An expression caption silently loads the whole table. | An expression caption still works with server search, because the search runs on `searchAttributes` and the caption is only displayed. |
| "Contains (fuzzy)" becomes exact matching with lazy loading. | Hybrid mode: the server narrows the candidates, then the browser ranks them with typo and abbreviation tolerance and highlights matches. In `auto` mode, a table smaller than `maxLoaded` gets full client-side fuzzy search with no loss at all. |
| No `filterable` check, so a calculated attribute fails at runtime. | Attributes that are not `filterable` are skipped, and a warning is shown in the console. If none are filterable, the widget falls back to client mode. |
| Looking up the current value of a database source filters the **caption** with the **value** (bug in 2.5.0). | The lookup filters with `equals(valueAttribute, currentValue)`, with limit 1, while the list is closed. The caption is cached after selection. |
| `setFilter`/`setLimit` are called during render. | Called only in effects, debounced (`filterDebounce`, default 200 ms). The limit is reset whenever the filter changes. |
| Type mismatch between value and target throws at runtime. | `editorConfig.check()` reports it in Studio Pro, and at runtime the widget shows a readable error. |
| No `check()` in the editor at all. | `check()` errors for missing or incompatible configuration. |
| 100 skeleton rows; no "more results" hint. | Loading row plus a "Showing the best N matches, keep typing" hint when the server has more. |

## Phase 1: database source and large tables (DONE)

Implemented in `src/data/` (`buildFilter.ts`, `useServerSearch.ts`, `valueTypes.ts`) and the container. Differences from the text below:
- The Mendix filter builders are injected into `buildFilter`/`useServerSearch` (`mendix/filters/builders` has no JS for jest and the demo); only the container imports them.
- `client` mode and the association source load `maxLoaded` when the widget mounts (as in version 1); `auto`, `server` and the database source load when the list opens.
- (Added later.) Server search tolerance: `diacriticVariants` (boolean, default true, group Search). The filter for each token prefix becomes an OR over spelling variants x attributes: every ASCII letter maps to itself plus its accented forms (fixed map in `buildFilter.ts`, lower case, a typed diacritic is not expanded), at most 32 variants per token (the prefix used for variants is shortened, never below 2 characters, otherwise only the first letters vary). If the server returns 0 items for a non-empty query in server mode, `useServerSearch` retries once with a 2-character prefix per word (still with variants); no loop, reset when the query tokens change, no extra UI. With the property off the filter is the plain one and no retry happens. An empty String target value counts as "no value" (no clear button, no lookup).
- The type mismatch message is shown whenever the pair is incompatible, not only on a write.
- The "type pair" check in `check()` stays runtime-only: the preview values carry no attribute types.
- `moreResultsText` uses `[count]` instead of `{1}`: Studio Pro treats `{1}` in a text template default as a template parameter and reports "Place holder index 1 is greater than 0" (verified 16.12.2026).

### New and changed properties

General → Data source:
- `source`: association | enumeration | **database**. Default association, so existing instances are unchanged.
- `optionsSource` (existing): used by association and database.
- `itemSelection`: selection Single, `dataSource=optionsSource`, `onChange=onSelectionAction`. Used only by the database source without a target ("listen to widget"). Multi was added in phase 2.

General → Caption:
- `captionType`: attribute | expression. Default **expression**, which keeps existing pages valid.
- `optionCaptionAttribute`: attribute String, `dataSource=optionsSource`.
- `optionCaption` (existing expression).
- `optionSearchText` (existing expression): client-side search text.

General → Store value (database only):
- `valueAttribute`: attribute on `optionsSource`, of type String, Integer, Long or Enum.
- `targetAttribute`: attribute on the context object, of type String, Integer, Long or Enum, with `onChange=onChangeAction`.
- Compatibility rules: String target ← String or Enum value. Integer/Long target ← Integer or Long value. Enum target ← Enum value. The universes should match; the editor cannot check this, so the runtime checks that the key exists.

Search → Server search (association and database):
- `loadingMode`: auto | client | server. Default auto.
  - **client**: as today; load up to `maxLoaded`, rank in the browser.
  - **server**: on open, load `pageSize` rows in datasource order. While typing, set a server filter from `searchAttributes` and load up to `maxLoaded` candidates, then rank them in the browser.
  - **auto**: on first open, load `maxLoaded`. If `hasMoreItems` is false, stay in client mode for the life of the widget; otherwise switch to server mode.
- `searchAttributes`: object list of `attribute` (String, `dataSource=optionsSource`). If it is empty and `captionType=attribute`, the caption attribute is used. If no filterable attribute is left, the widget falls back to client mode and logs `console.warn` once.
- `serverTokenLength`: integer, default 3. The server filter uses only the first N characters of each word (0 = the whole word). This tolerates typos and missing endings ("warszwa" → "war"). Missing diacritics are handled by `diacriticVariants` (see the note under Phase 1); a normalized attribute is still the most robust option for huge tables.
- `pageSize`: integer, default 100. Page size when browsing without text; scrolling to the bottom adds one page (`setLimit(limit + pageSize)` while `hasMoreItems`).
- `filterDebounce`: integer ms, default 200.
- Existing `maxLoaded` (1000) is the candidate cap in auto and server modes.

Editability (database without target only):
- `customEditability`: default | never | conditionally.
- `customEditabilityExpression`: expression Boolean, default false. The official 2.9.0 semantics apply: read-only when the expression is not true.

Events:
- `onSelectionAction`: runs when the `itemSelection` selection changes (official "On selection").

### Loading behaviour (all datasource sources)
- Read-only: load nothing (`setLimit(0)`). The caption comes from `reference.value` (association) or from the value lookup (database).
- Closed list, association: no list load is needed; the caption comes from `optionCaption.get(reference.value)`.
- Closed list, database with a target value: `setFilter(equals(attribute(valueAttribute.id), literal(v)))` with `setLimit(1)`, then read the caption from the returned item and cache it per value. Integer/Long values use `literal(Big)`, Enum and String use `literal(string)`.
- Open list: clear the lookup filter and apply the mode rules above. The previously selected caption stays visible from the cache.
- Server filter for query tokens t1..tn and attributes a1..am: `and(or(contains(a1, t1'), ..., contains(am, t1')), ...)`, where `t'` is the token cut to `serverTokenLength` and normalized to lower case. `and`/`or` need at least 2 arguments, so a single condition is passed directly.
- After the filter changes: `setLimit(maxLoaded)`. After it is cleared: `setLimit(pageSize)`.
- Status texts:
  - `loadingText` while loading;
  - `moreResultsText` (new textTemplate, default "Showing the best [count] matches. Keep typing to narrow down.") when `hasMoreItems` is true in server mode with a query. `[count]` is the rendered row count, filled in by the UI.

### Writing values
- Database with target: `targetAttribute.setValue(valueAttribute.get(item).value)`. Clearing calls `setValue(undefined)`. If `itemSelection` is configured, it is kept in sync.
- Database without target: `itemSelection.setSelection(item | undefined)`.
- On a type mismatch, nothing is written and the validation area shows the message "Enhanced Combo Box: value attribute type X cannot be stored in target attribute type Y."

### Editor (`editorConfig.ts`)
Visibility rules:
- **Association:** hide the database-only properties.
- **Enumeration:** hide all datasource properties.
- **Database:** hide `reference`.
- **Captions:** `captionType` controls whether `optionCaption` or `optionCaptionAttribute` is shown.
- **Database without target:** show the custom editability properties; hide them with a target.
- **Server search:** hide the server properties when `loadingMode=client`.

`check()` errors:
- source database without `optionsSource`;
- caption not set for the chosen caption type;
- `valueAttribute` without `targetAttribute`, or the other way round;
- an incompatible type pair (the editor has the attribute types through the `values` param only partly; if the types are not available, the check is runtime-only);
- `loadingMode=server` with no `searchAttributes` and `captionType=expression`;
- `pageSize < 1`, `maxLoaded < 1`, `serverTokenLength < 0`, `filterDebounce < 0`.

### Demo
- Add a "Server mode: 50 000 products" card with a fake `ListValue`. It applies the filter in JS with an artificial 150 ms delay, so the debounce, paging and "best N" hint are visible.

### Tests
- A hand-written mock `ListValue` (`setFilter`, `setLimit`, `limit`, `filter`, `hasMoreItems`, `status`, `items`, `reload`) plus mock attributes.
- Cases:
  - auto mode stays client when `hasMoreItems` is false, and switches to server when it is true;
  - the filter tree is built for 1 and many tokens and attributes;
  - a non-filterable attribute is skipped;
  - debounce;
  - limit reset;
  - scroll paging;
  - database lookup by value;
  - writing String / Integer (Big) / Enum targets;
  - type mismatch message;
  - selection without target;
  - custom editability;
  - read-only loads nothing.

## Phase 2: multi-select (reference set and database Multi) (DONE)
- `reference` also accepts ReferenceSet; `itemSelection` also accepts Multi.
- `selectionMethod` checkbox | rowclick, `selectedItemsStyle` text | boxes (chips with ×, keyboard accessible: our fix for the official span without tabindex), `selectAllButton` + `selectAllButtonCaption`, `selectedItemsSorting` caption | none, `removeValueAriaLabel`, and the a11y text "No options selected." as a property.
- Better than official: select all covers the server result when its count is known, chips can be removed with Backspace, and keyboard focus works on chips.

Implemented (16.12.2026). Differences from the text above:
- **Detection at runtime.** `reference` accepts `Reference` and `ReferenceSet` (`reference.type === "ReferenceSet"`), `itemSelection` accepts `Single` and `Multi` (`itemSelection.type === "Multi"`). A Multi selection ignores `targetAttribute`/`valueAttribute` (the editor hides them and `check()` reports them).
- **Properties** in the group "Multiple selection": `selectionMethod` (checkbox | rowclick, default checkbox), `selectedItemsStyle` (text | boxes, captions "Text"/"Labels", default text), `selectAllButton` (false), `selectAllButtonCaption` (textTemplate, "Select all"), `selectedItemsSorting` (caption | none, default none; captions "Caption"/"Default"); in Accessibility `removeValueAriaLabel` ("Remove value") and `a11yNoOptionsSelected` ("No options selected."). All have defaults, so existing single-select instances stay valid.
- **Select all covers all ranked matches, not only the rendered rows**, and not "the server result": the server count is not known in the client, so it works on the loaded candidates (up to `maxLoaded`). The button is labelled "<caption> (N)" with N = number of matching options. Checkbox method: toggles (all matches selected -> deselect them); row click: only adds. Keyboard: Ctrl+A / Cmd+A with the list open and an empty query. Other selected objects stay selected.
- **Row click** hides selected options and forces labels; **Space** toggles only while the query is empty; **Backspace** in an empty input removes the last selected item (labels and text style); the clear button writes an empty array.
- **Writing**: `reference.setValue(ObjectItem[])` / `itemSelection.setSelection(ObjectItem[])`. Items are resolved from the loaded rows plus the current value, so selected objects outside the loaded page survive; their captions come from the caption attribute/expression `get(item)`.
- **Labels** are `<span>` chips with a real `<button type="button">` remove control (`aria-label` = removeValueAriaLabel + caption), keyboard focus moves to the next label after a keyboard removal, to the input after a mouse removal.
- **Text style**: while not typing the input holds the comma-separated captions (text selected on focus/click, so typing replaces it; text typed after the captions is taken as the query).
- **Editor**: the Multiple-selection group is shown for the association source (the editor cannot see the association type; descriptions say "Only for reference sets / Multi selection") and for the database source only with a Multi selection; hidden for enumeration. `selectedItemsStyle` is hidden for row click, the select-all caption when select all is off. `check()` error: Multi selection with a target or value attribute.
- Read-only: Content only shows the joined captions; Control a read-only input (labels without remove buttons).

## Phase 3: content and sources (DONE)
- Custom content: `customContentType` yes | listItem | no, `customContent` widgets with `dataSource=optionsSource`. Highlighting is not available in custom content.
- Static source: `staticAttribute` (String/Enum/Integer/Long/Boolean/DateTime/Decimal) + object list `staticValues` (value expression, caption textTemplate, custom content). Fuzzy ranking also applies to static values (the official widget never re-ranks them).
- Boolean source: `booleanAttribute`, with captions from `formatter`.

Implemented (16.12.2026). Differences from the text above:
- **Properties:** `source` has the new values `boolean` and `static` (default unchanged). `staticValues` has `staticValue` (`expression`, `<returnType assignableTo="../staticAttribute" />`, as in the official XML), `staticCaption` (textTemplate) and `staticCustomContent` (widgets). The new attributes and lists are `required="false"` (the official ones are required but hidden), so existing instances stay valid; `check()` reports what is missing. `customContent` is `required="false"` too, and `check()` asks for at least one widget when custom content is on.
- **One `customContentType` for all sources.** Static rows use their own `staticCustomContent`; `customContent` is for association and database. `customContent` is hidden when the type is No and for static, `staticCustomContent` (inside the object list rows) is hidden when the type is No. Not available for enumeration and Boolean.
- **Boolean:** options in the order of `booleanAttribute.universe` (fallback `[true, false]`), ids `"true"`/`"false"`, captions `formatter.format(value)`, write `setValue(id === "true")`. The clear button is never shown (also for a static source with a Boolean attribute), as in the official widget.
- **Static ids:** `static:<typed value>`, for example `static:s:red`, `static:n:1.5`, `static:d:1700000000123`. Numbers are compared as numbers (`Big.toString()` normalises 1.50 to 1.5), dates by `getTime()`. A value that is configured twice gets `#2`, `#3` on the later rows (the suffix depends on the order, documented). A row without a value is skipped. The selected option is derived from the attribute value on every render, so an external clear or change is shown at once. An empty String value selects nothing, unless a row has the value "".
- **Custom content "yes"** renders the content as an `aria-hidden` overlay on top of the input (single selection, not typing); the input value stays the caption. The row of the list gets `aria-label` = caption when it has custom content. Multi selection keeps text captions. An association's selected object that is not in the loaded rows asks `customContent.get(selectedObject)` (wrapped in try/catch; the fallback is the caption). Tested in a running 11.12.6 app.

## Phase 4: filter and events (DONE)
- `filterType`: fuzzy (ours, default) | contains | startsWith | none. `none` = plain dropdown with a read-only input.
- `onFilterInputAction` with action variable `filterInput` (String), debounced by `filterDebounce`.
- `loadingType` spinner | skeleton (at most 5 skeleton rows, not 100).
- `a11yNoOptions` text (official 2.11).
- Atlas design properties (`design-properties.json` in a theme module): hide background, color.

Implemented (16.12.2026). Differences from the text above:
- **filterType values and meaning.** Fuzzy = our ranking. Contains = the whole trimmed query occurs in the caption (or search text), normalised (case, diacritics, runs of spaces), original order, highlighted. Starts with = the caption (or search text) begins with the query. This is a **text prefix**, unlike the official client mode ("any word starts with") and equal to the official server `startsWith`. Neither mode re-ranks (the official exact modes do not either). The official "Contains (exact)" is our Contains.
- **Server side.** Contains and fuzzy use the same server filter (it only produces candidates, the browser then applies the chosen matching). Starts with: the first word uses `startsWith` (OR across attributes and spelling variants), the other words `contains`; the `FilterBuilders` interface has `startsWith` as an optional member and the filter falls back to `contains` without it. The plan key carries `|s`, so switching the type re-applies the filter. None never sets a filter; a server-mode list pages without any search attribute (and without the console warning).
- **None.** The input is `readOnly` with `aria-autocomplete="none"` and a pointer cursor; click (a second click closes), Arrow Down/Up, Enter and Space open the list; Space and Enter choose, Escape and Tab close. `onQueryChange` only ever gets "". Editor: hides `fuzziness`, `optionSearchText`, `highlightMatches`, the server search settings, `filterDebounce` and `onFilterInputAction`.
- **`onFilterInputAction`:** `<actionVariables><actionVariable key="filterInput" caption="Filter input" type="String"/></actionVariables>` (the generator emits `ActionValue<{ filterInput: Option<string> }>`, checked in the generated typings, `execute({ filterInput })`). Never on mount or on open, debounced with `filterDebounce` (0 = at once), guarded by `canExecute`; a change of the text back to "" (clear or close) runs it once with "". `filterDebounce` is shown for a list source in server or auto mode or when the action is set.
- **`loadingType`:** spinner keeps the loading text and adds a CSS spinner; skeleton shows at most 5 rows (2 below loaded options), `aria-hidden`, plus the loading text for screen readers only; the list keeps `aria-busy`. Only the list sources load, so the editor hides `loadingType` for the others.
- **`a11yNoOptions`** (default "No options available.") replaces the option count line in the live region when the list is open, not loading, and has 0 rows.
- **Design properties:** README section "Design properties" has the `design-properties.json` snippet for the widget id and the classes are in `EnhancedComboBox.scss` (`enhanced-combobox-no-background`, `enhanced-combobox-color-{primary,success,warning,danger}`). Because the widget is labelled, Mendix puts the classes on the wrapper, so the selectors target descendants. Tested in a running 11.12.6 app.

## Properties dialog

Restructured exactly to `docs/PROPERTIES-LAYOUT.md` (tabs General, Search, Events, Accessibility, Advanced; system properties Label, Visibility and Editability in the General groups; no own Common tab, so `Name` and Tab index come from Studio Pro) and one-line captions and descriptions. Prettier cannot wrap the XML text any more (override in `prettier.config.js`). The `editorConfig` hides properties per source, custom content type and filter type. Differences: `showFooter` and `menuFooterContent` moved into the General group, `loadingMode` and `pageSize` moved to Advanced "Performance" (renamed "Server search page size"), `clearable` moved to General, `loadingText` and `moreResultsText` to Advanced "Texts".

## Full coverage table

Every official 2.5.0 property, with the phase that covers it:

| Official key | Ours | Phase |
| --- | --- | --- |
| source (context/database/static) | `source` (association/enumeration/database/boolean/static) | 1 / 3 (done) |
| optionsSourceType | merged into `source` | 1 / 3 (done) |
| attributeEnumeration | `enumAttribute` | done |
| attributeBoolean | `booleanAttribute` | 3 (done) |
| optionsSourceDatabaseDataSource, optionsSourceAssociationDataSource | `optionsSource` | done / 1 (done) |
| optionsSourceDatabaseItemSelection | `itemSelection` | 1 (Single, done), 2 (Multi, done) |
| *CaptionType, *CaptionAttribute, *CaptionExpression | `captionType`, `optionCaptionAttribute`, `optionCaption` | 1 (done) |
| optionsSourceDatabaseValueAttribute, databaseAttributeString | `valueAttribute`, `targetAttribute` | 1 (done) |
| attributeAssociation | `reference` | done (Reference), 2 (ReferenceSet, done) |
| staticAttribute, optionsSourceStaticDataSource | `staticAttribute`, `staticValues` | 3 (done) |
| emptyOptionText, noOptionsText, clearable | `placeholder`, `noResultsText`, `clearable` | done |
| *CustomContentType, *CustomContent | `customContentType`, `customContent` (static rows: `staticCustomContent`) | 3 (done) |
| showFooter, menuFooterContent | same | done |
| selectionMethod, selectedItemsStyle, selectAllButton, selectAllButtonCaption, selectedItemsSorting | same | 2 (done) |
| customEditability, customEditabilityExpression | same | 1 (done) |
| readOnlyStyle | same | done |
| onChangeEvent, onChangeDatabaseEvent, onEnterEvent, onLeaveEvent | `onChangeAction`, `onSelectionAction`, `onEnterAction`, `onLeaveAction` | done / 1 (done) |
| onChangeFilterInputEvent, filterInputDebounceInterval | `onFilterInputAction`, `filterDebounce` | 4 (done) / 1 (done) |
| ariaRequired, ariaLabel, clearButtonAriaLabel, a11ySelectedValue, a11yOptionsAvailable, a11yInstructions | same | done |
| removeValueAriaLabel | same | 2 (done) |
| lazyLoading | `loadingMode` (auto/client/server) | 1 (done) |
| loadingType | `loadingType` | 4 (done) |
| filterType | `filterType` + our `fuzziness` | 4 (done) |
| (2.11) no options status text | `a11yNoOptions` | 4 (done) |
