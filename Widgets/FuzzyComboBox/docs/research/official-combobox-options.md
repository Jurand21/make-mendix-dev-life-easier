# Official Mendix Combo Box v2.5.0 - option inventory

Sources:
- Widget XML from the official mpk: a local scratch folder (cb-official\x\Combobox.xml, not in the repo) (authoritative for keys, groups, defaults).
- Docs: https://docs.mendix.com/appstore/widgets/combobox/ (current docs describe newer versions than 2.5.0, e.g. 2.8.0 / 2.9.0 notes; flagged below).
- Our widget: `Z:\PROJECTS\MENDIX\Widgets\FuzzyComboBox\src\EnhancedComboBox.xml` (key `fuzzy.enhancedcombobox.EnhancedComboBox`).

Legend for "Ours": yes / partial / no, plus our key. "Req" = required in XML (default of the XML schema when attribute is missing: properties are required unless `required="false"`; only explicit values are shown, "(implicit)" = not stated in XML).
Visibility of properties in Studio Pro is conditional (the mpk has a runtime `editorConfig` that hides properties by Source/Type). The XML itself does not contain these rules; the "Applies to" column is derived from key naming + the docs.

Studio Pro order = XML order: tabs General, Events, Accessibility, Advanced. The nested groups are shown as section headers on the tab. The docs' "Common" tab and "Styling" (Design properties) are system tabs.

---

## 1. Tab "General"

### 1.1 Group "Data source"

| Key | Caption | Type | Default | Req | Applies to | Meaning | Ours |
|---|---|---|---|---|---|---|---|
| `source` | Source | enum: context / database / static | context | yes | all | Where options come from: Context (association, enumeration, boolean attribute of the context object), Database (list datasource, sets a String/Integer/Long/Enum attribute or a selection), Static (manually defined values) | partial: `source` (association / enumeration only; no database, no static) |
| `optionsSourceType` | Type | enum: association / enumeration / boolean | association | yes | Source = Context | Kind of context attribute | partial: no separate key; our `source` mixes both (association, enumeration), no boolean |
| `attributeEnumeration` | Attribute | attribute (Enum), setLabel | - | yes | Context + Enumeration | Enum attribute that stores the choice | yes: `enumAttribute` (we have it optional, with onChange) |
| `attributeBoolean` | Attribute | attribute (Boolean), setLabel | - | yes | Context + Boolean | Boolean attribute | no |
| `optionsSourceDatabaseDataSource` | Selectable objects | datasource list | - | no | Source = Database | Objects offered as options | partial: `optionsSource` (we use it for association source; datasource list) |
| `optionsSourceDatabaseItemSelection` | Selection type | selection (Single / Multi), dataSource = DB datasource, onChange = `onChangeDatabaseEvent` | - | (implicit) | Source = Database | Selection helper object (2.0+). Single or Multi. Affects how "listen to widget" sources see the data | no |

### 1.2 Group "Caption"

| Key | Caption | Type | Default | Req | Applies to | Meaning | Ours |
|---|---|---|---|---|---|---|---|
| `optionsSourceAssociationCaptionType` | Caption type | enum: attribute / expression | attribute | no | Context + Association | Option text from an attribute or an expression | partial: only expression (`optionCaption`) |
| `optionsSourceDatabaseCaptionType` | Caption type | enum: attribute / expression | attribute | no | Database | same | partial: see above |
| `optionsSourceAssociationCaptionAttribute` | Caption | attribute String, dataSource = association datasource | - | yes | Association + caption type Attribute | Caption attribute | no (expression only) |
| `optionsSourceDatabaseCaptionAttribute` | Caption | attribute String, dataSource = DB datasource | - | yes | Database + Attribute | Caption attribute | no |
| `optionsSourceAssociationCaptionExpression` | Caption | expression String, dataSource = association datasource | - | yes | Association + Expression | Caption expression | yes: `optionCaption` (not required in ours) |
| `optionsSourceDatabaseCaptionExpression` | Caption | expression String, dataSource = DB datasource | - | yes | Database + Expression | Caption expression | partial: `optionCaption` (shared) |

### 1.3 Group "Store value" (Database source, Single only)

| Key | Caption | Type | Default | Req | Applies to | Meaning | Ours |
|---|---|---|---|---|---|---|---|
| `optionsSourceDatabaseValueAttribute` | Value | attribute on DB datasource; String, Integer, Long, Enum | - | no | Database, Selection type Single | Attribute of the selectable object whose value is written to the target attribute | no |
| `databaseAttributeString` | Target attribute | attribute (context); String, Integer, Long, Enum; setLabel | - | no | Database, Single | Context attribute that receives the value. Without it the widget only drives the Selection helper (On selection event) | no |

### 1.4 Group "Attribute" (association)

| Key | Caption | Type | Default | Req | Applies to | Meaning | Ours |
|---|---|---|---|---|---|---|---|
| `attributeAssociation` | Entity | association (Reference, ReferenceSet), selectableObjects = association datasource, setLabel | - | yes | Context + Association | Association that stores the selection. ReferenceSet gives multi-select | partial: `reference` (Reference only, onChange = `onChangeAction`) |
| `optionsSourceAssociationDataSource` | Selectable objects | datasource list | - | no | Context + Association | Objects offered as options | yes: `optionsSource` |

### 1.5 Group "Values" (Static source)

| Key | Caption | Type | Default | Req | Applies to | Meaning | Ours |
|---|---|---|---|---|---|---|---|
| `staticAttribute` | Attribute | attribute; String, Enum, Integer, Long, Boolean, DateTime, Decimal; setLabel | - | yes | Static | Target attribute | no |
| `optionsSourceStaticDataSource` | Values | object list (properties below) | - | yes | Static | Manual option list | no |
| - `staticDataSourceValue` | Value | expression, returnType assignableTo `../staticAttribute` | - | (implicit yes) | Static | Value to be set | no |
| - `staticDataSourceCustomContent` | Custom content | widgets | - | (implicit yes) | Static + custom content | Option content | no |
| - `staticDataSourceCaption` | Caption | textTemplate | - | (implicit yes) | Static | Caption shown | no |

### 1.6 Group "General"

| Key | Caption | Type | Default | Req | Applies to | Meaning | Ours |
|---|---|---|---|---|---|---|---|
| `emptyOptionText` | Placeholder text | textTemplate | - | no | all | Text when nothing selected | yes: `placeholder` (default "Search...") |
| `noOptionsText` | No options text | textTemplate | - | no | all | Text when filter yields nothing or no options | yes: `noResultsText` (default "No results") |
| `clearable` | Clearable | boolean | true | (implicit) | all | Clear button for whole selection | yes: `clearable` (in our group "Search") |
| `optionsSourceAssociationCustomContentType` | Custom content | enum: yes / listItem ("List items only") / no | no | yes | Association | Custom widgets in options (and selected value for "Yes") | no |
| `optionsSourceAssociationCustomContent` | Custom content | widgets, dataSource = association ds | - | yes | Association + custom content != No | Content per option | no |
| `optionsSourceDatabaseCustomContentType` | Custom content | enum: yes / listItem / no | no | yes | Database | as above | no |
| `optionsSourceDatabaseCustomContent` | Custom content | widgets, dataSource = DB ds | - | yes | Database + custom content | as above | no |
| `staticDataSourceCustomContentType` | Custom content | enum: yes / listItem / no | no | (implicit) | Static | as above | no |
| `showFooter` | Show footer | boolean | false | (implicit) | all | Enables footer content | yes: `showFooter` (our group "Footer") |
| `menuFooterContent` | Footer content | widgets | - | no | showFooter = true | Widgets below the list (link, button, image; e.g. "new item") | yes: `menuFooterContent` |

### 1.7 Group "Multiple-selection (reference set)" (Context + Association with ReferenceSet only)

| Key | Caption | Type | Default | Req | Meaning | Ours |
|---|---|---|---|---|---|---|
| `selectionMethod` | Selection method | enum: checkbox / rowclick | checkbox | yes | Checkbox per option, or Row click (selected items are removed from the option list and deselected from the selection display) | no (single-select only) |
| `selectedItemsStyle` | Show selected items as | enum: text / boxes ("Labels") | text | yes | Comma text or labels with remove buttons (only for Checkbox and no custom content) | no |
| `selectAllButton` | Show select all | boolean | false | yes | Select/deselect-all button above options (disabled with no options) | no |
| `selectAllButtonCaption` | Caption for select all | textTemplate | en_US "Select all", nl_NL "Selecteer alles" | yes | Button caption | no |

### 1.8 System groups (end of General tab)

| Group | Content | Ours |
|---|---|---|
| "Label" | `systemProperty Label` | yes (group "Common": Label) |
| "Conditional visibility" | `systemProperty Visibility` | yes (in "Common") |
| "Editability" | `systemProperty Editability` + below | partial |

Editability group custom properties:

| Key | Caption | Type | Default | Meaning | Ours |
|---|---|---|---|---|---|
| `customEditability` | Editable | enum: default / never / conditionally | default | Own editability when there is no target attribute (association/DB-without-target). Docs: with Target attribute set, normal Editability applies | no (we rely on system Editability) |
| `customEditabilityExpression` | Condition | expression Boolean | false | Used when Editable = Conditionally. Docs: inverted behaviour fixed in 2.9.0 | no |
| `readOnlyStyle` | Read-only style | enum: bordered ("Control") / text ("Content only") | text | Appearance in read-only | yes: `readOnlyStyle` (same default and values) |

Our extra system properties: `Name`, `TabIndex` (in our group "Common"); official has none of them in this XML (Name/TabIndex appear under its Common tab by default for plugin widgets without needsEntityContext... not verified).

---

## 2. Tab "Events"

| Key | Caption | Type | Default | Req | Applies to | Meaning | Ours |
|---|---|---|---|---|---|---|---|
| `onChangeEvent` | On change | action | - | no | Context sources | Runs when the attribute value changes | yes: `onChangeAction` |
| `onChangeDatabaseEvent` | On change (docs: "On selection") | action; also `onChange` target of Selection helper | - | no | Database | Runs when selection changes or initializes. Docs: "On selection" was called "On change" before 2.8.0; "On change" for DB sources needs a Target attribute and runs only on actual selection change (2.8.0+) | no |
| `onEnterEvent` | On enter | action | - | no | all | Focus gained | yes: `onEnterAction` |
| `onLeaveEvent` | On leave | action | - | no | all | Focus lost | yes: `onLeaveAction` |
| `onChangeFilterInputEvent` | On filter input change | action with variable `filterInput` (String, caption "Filter Input") | - | no | all | Runs on filter text change; text passed in `filterInput` | no |
| `filterInputDebounceInterval` | Debounce interval | integer | 200 | yes | all | ms debounce for each filter input change event. Docs: applies to datasource filtering and the filter-input action | no (we filter client-side, no debounce) |

---

## 3. Tab "Accessibility"

| Key | Caption | Type | Default | Meaning | Ours |
|---|---|---|---|---|---|
| `ariaRequired` | Aria required | expression Boolean | false | Announced as required | yes: `ariaRequired` (caption "Required") |
| `ariaLabel` | Aria label | textTemplate | en "Combo box", nl "Keuzelijst" | Describes the combo box | yes: `ariaLabel` (no default text in ours) |
| `clearButtonAriaLabel` | Clear selection button | textTemplate | en "Clear selection" | Clear button | yes: `clearButtonAriaLabel` |
| `removeValueAriaLabel` | Remove value button | textTemplate | en "Remove value" | Remove chip button (multi labels) | no |
| `a11ySelectedValue` | Selected value | textTemplate | "Selected value:" | Status message prefix, e.g. "Selected value: Avocado, Apple, Banana." | yes: `a11ySelectedValue` |
| `a11yOptionsAvailable` | Options available | textTemplate | "Number of options available:" | Count appended automatically | yes: `a11yOptionsAvailable` |
| `a11yInstructions` | Instructions | textTemplate | "Use up and down arrow keys to navigate. Press Enter or Space Bar keys to select." | Read after status | yes: `a11yInstructions` (our default says only Enter) |

Groups: "Accessibility" (ariaRequired), "Aria labels", "Accessibility status message".

---

## 4. Tab "Advanced"

| Group | Key | Caption | Type | Default | Req | Meaning | Ours |
|---|---|---|---|---|---|---|---|
| Performance | `lazyLoading` | Lazy loading | boolean | true | (implicit) | Load options only when menu opens. Not available for enumeration, Boolean, static sources, or when caption type is Expression | no (we always load up to `maxLoaded`) |
| Performance | `loadingType` | Loading type | enum: spinner / skeleton | spinner | yes | Visual while loading; only with lazy loading | partial: `loadingText` (text only) |
| Multiple-selection | `selectedItemsSorting` | Selected items sorting | enum: caption / none ("Default") | none | yes | Sort of selected items; Default = datasource order, or click order for DB source without target | no |
| Filter | `filterType` | Filter type | enum: contains ("Contains (fuzzy)") / containsExact ("Contains (exact)") / startsWith ("Starts-with") / none ("None") | contains | (implicit) | Matching of typed text (see section 5) | partial: `fuzziness` (strict/normal/loose; own algorithm) |

---

## 5. Our-only properties (not in official widget)

| Our key | Meaning |
|---|---|
| `optionSearchText` | Separate expression to search on instead of caption |
| `maxResults` (50) | Max rows shown |
| `maxLoaded` (1000) | Max objects loaded and ranked client-side |
| `highlightMatches` (true) | Highlight matched characters |
| `loadingText`, `noResultsText`, `placeholder` | Texts (official has only placeholder / no options) |

---

## 6. Notes from the docs (https://docs.mendix.com/appstore/widgets/combobox/)

- Sources: context (association / enumeration / Boolean), database list, static values.
- Database list: "sets the value of a String, Integer, Long, or Enumeration attribute from options drawn from an attribute of the same type." Selection type (2.0+) Single/Multi; Store value only for Single.
- Static: sets String, Enumeration, Integer, Long, Boolean, DateTime, Decimal.
- Custom content: Yes = options and selected value; List items only = options custom, selected value shows caption; No = text only.
- Multi (Reference set): Row click removes selected from option list; Labels only available for Checkbox without custom content.
- Filter type (docs): Contains (fuzzy) = characters appear in order, not necessarily adjacent; Contains (exact) = one continuous string; Starts-with = a word in the caption starts with the text; None = no typing to search. "With lazy loading on and association or database data, fuzzy works like exact." (i.e. server-side filtering uses `contains`).
- Debounce interval: default 200 ms; applies to data source filtering and to On filter input change.
- Lazy loading: each request fetches 100 items, more are loaded when the user scrolls to the bottom. Microflow/nanoflow sources are not recommended with lazy loading if they return more than 100 items. A caption of type Expression disables lazy loading (workaround from docs: custom content with caption type Attribute). Not available for enum, Boolean, static.
- Limitation: inside a data view, without store value attribute, the data view's Editability (Never / Conditionally) is not applied to the combo box; set the combo box's own Editable.
- Version notes in the docs: 2.0 selection type; 2.8.0 On change/On selection split; 2.9.0 Condition expression inversion fixed. The v2.5.0 XML here has `onChangeDatabaseEvent` caption "On change" (pre-2.8 naming).
- Screenshots (alt text absent; per surrounding text): combobox-demo.gif (combo box in use), show-footer.png (footer area with custom widgets), combobox-showselected.png (labels with remove buttons above, comma text below), select-all.png (select/deselect-all button in the options header). Images were not fetched; descriptions come from captions/context.
- Docs page was read in full for the first 100k characters (all widget content); the remainder was site boilerplate.

---

## 7. Client API facts for a database source with server-side filtering (Mendix 11)

Sources: https://docs.mendix.com/apidocs-mxsdk/apidocs/pluggable-widgets-client-apis-list-values/ , https://docs.mendix.com/apidocs-mxsdk/apidocs/pluggable-widgets-client-apis/ , https://docs.mendix.com/apidocs-mxsdk/apidocs/pluggable-widgets-property-types/ . Fetched pages were read for the first 100k chars (API content); the docs state no minimum Mendix version for these list-value features, except where listed.

**ListValue**
```ts
interface ListValue {
  status: ValueStatus; offset: number; limit: number;
  setOffset(offset: number): void;
  setLimit(limit: Option<number>): void;
  requestTotalCount(needTotalCount: boolean): void;
  hasMoreItems?: boolean; totalCount?: number;
  items?: ObjectItem[];
  sortOrder: SortInstruction[]; filter: Option<FilterCondition>;
  setSortOrder(sortOrder: Option<SortInstruction[]>): void;
  setFilter(filter: Option<FilterCondition>): void;
  reload(): void; // described in text, not in the interface listing
}
```
- Defaults: `offset` 0, `limit` undefined (all items). `setLimit(0)` returns empty without a server request. `setFilter(undefined)` clears the filter; `setSortOrder(undefined)` restores default order.
- `items` are `ObjectItem` ({ id }) only; values are read via linked props (`attr.get(item)`).
- `status`: Loading / Unavailable / Available. In Unavailable `items` is undefined; in Loading the previous items may still be returned if the earlier state was Available.
- `hasMoreItems`: use for "load more"; docs prefer it over `totalCount`. `totalCount` only after `requestTotalCount(true)`.
- Typical paging: `setLimit(n)` then, when `hasMoreItems`, `setLimit(limit + n)` (or setOffset for pages). Server round trip happens on each change.
- Database and XPath sources: paging, sorting, filtering run on the back end. Other sources (microflow, nanoflow, association...): full set sent to the client, filtering/paging on client, `items` has only the page.
- Sorting: `type SortInstruction = [id: ListAttributeId, dir: "asc" | "desc"]`; check `attr.sortable` first.

**Filter builders** (`import { attribute, literal, contains, startsWith, endsWith, equals, notEqual, and, or, not, greaterThan, ... , association, empty } from "mendix/filters/builders"`)
- `literal(value)` accepts boolean, string, Big, Date, undefined.
- `contains`, `startsWith`, `endsWith`: supported on String, Integer, Long, Decimal attributes, with String literals. (Docs table.)
- `equals` / `notEqual`: any attribute or literal type. `greaterThan`/`lessThan` (and OrEqual): String, HashString, Enumeration, AutoNumber, Integer, Long, Decimal, DateTime.
- `and`, `or`: 2 or more args; `not`: 1 arg.
- Filterable attribute types: Boolean, DateTime, AutoNumber, Integer, Long, Decimal, Enum, String, HashString. Not filterable: Binary, EnumSet, ObjectReference, ObjectReferenceSet.
- Doc typos to watch: `notEquals` vs `notEqual` (use the one exported by the installed `mendix` typings), `endsWith` example calls `startsWith`.
- Example: `ds.setFilter(or(contains(attribute(captionAttr.id), literal("abc")), ...))`.

**Filterable / sortable flags**
- `ListAttributeValue` has `sortable: boolean` and `filterable: boolean`. Filtering/sorting an attribute with flag false "leads to an error during the execution time" (docs).
- `ListAssociationValue` has `filterable` only.
- **Expressions:** the docs do not say `ListExpressionValue` can be filtered or sorted; it only documents `get(item)`. Treat expressions as NOT filterable server-side. This is consistent with the official widget: Caption type Expression disables lazy loading (so it filters client-side).
- The property-types page documents no `filterable` XML attribute on property definitions (no mention of it in the fetched text). The flags are computed by the runtime for attributes linked to a datasource (`dataSource="..."`).
- `ListAttributeValue<T>`: `get(item): EditableValue<T>` (always readonly), `id`, `sortable`, `filterable`, `type`, `formatter`, `universe` (Enumeration only).

**setLimit / hasMoreItems interaction**: no explicit text beyond: `hasMoreItems` signals more data beyond `offset + limit`. Official widget fetches 100 per request and grows the limit on scroll to bottom. After `setFilter`, the limit/offset are kept (docs on `reload`: it keeps filter, offset, limit, totalCount flag, sortOrder), so reset the limit yourself when the filter changes.

**Writing values**
- `EditableValue<T>`: `value`, `setValue(value: T | undefined)`, `setTextValue(string)` (parses; invalid gives `value` undefined), `displayValue`, `readOnly`, `validation`, `setValidator(fn)`, `formatter`, `setFormatter`, `universe` (Boolean/Enum). `setValue` is not guaranteed synchronous; an invalid value only updates the prop and reports validation.
- Integer / Long / Decimal use Big.js (`Big`), version 6.0 re-exported since Mendix 9.0 (`import Big from "big.js"` in the widget; the docs show no import statement). Set with `attr.setValue(new Big("51.907"))`, clear with `setValue(undefined)`, or `setTextValue("1234.5")`. For a DB source storing an Integer/Long value from an Integer/Long attribute of the option, read `valueAttr.get(item).value` (a Big) and pass it to `target.setValue(...)` directly. String/Enum: plain string.
- Enum attributes: `value` is the enum key string; `universe` lists allowed keys.

**Selection**
- `SelectionValue<T>`: `selection`, `setSelection(value)`. Single: `SelectionValue<Option<ObjectItem>> & { type: "Single" }`; Multi: `SelectionValue<ObjectItem[]> & { type: "Multi" }`. XML: `<property type="selection" dataSource="ds"><selectionTypes><selectionType name="Single"/>...`; dataSource must be a list datasource; optional `onChange` action path. No introduction version given.
- Association props: `ReferenceValue` / `ReferenceSetValue` are `ModifiableValue` with `value`, `setValue`, `type` ("Reference" | "ReferenceSet"). `selectableObjects` must point to the datasource; items passed to `setValue` must come from that datasource.

**Actions with variables**
- XML: `<actionVariables><actionVariable key="filterInput" caption="..." type="String"/></actionVariables>`. Type mapping: String to string, Integer/Decimal to Big, DateTime to Date, Boolean to boolean.
- Client: `ActionValue<{ filterInput: Option<string> }>`; `action.execute({ filterInput: "abc" })`. Variables may be `undefined` but must be set explicitly. `canExecute`, `isExecuting`, `execute()` (asynchronous).

**Version notes (from the docs)**
- Object (single) datasource: Mendix 11.11. System texts: 11.15; overriding system texts: 11.17. `allowUpload`: 11.8 (native 11.11).
- No minimum versions are given for list `setFilter`, `setLimit`, `hasMoreItems`, `requestTotalCount`, `filterable`, selection props or action variables in the fetched text.

**Implications for our widget (not from the docs, analysis)**
1. A database source = `datasource isList` + `attribute dataSource=...` for caption/value (String attribute for caption so `contains` can be pushed server-side; check `.filterable`).
2. Server-side filter: debounce typed text, `setFilter(contains(attribute(captionAttr.id), literal(text)))`, `setLimit(100)`, show "load more" using `hasMoreItems`. Fuzzy ranking can only run on the loaded page, same as the official widget ("fuzzy works like exact" with lazy loading).
3. Expression captions cannot be filtered server-side: fall back to client-side (load up to `maxLoaded`) like the official widget, or add a separate filterable String attribute for the search.
4. Storing a value requires Big for Integer/Long targets.
