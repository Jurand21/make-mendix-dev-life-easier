# Enhanced Combo Box: design

Pluggable web widget for **Mendix 11 with the React client only** (exact minimum 11.x confirmed in Studio Pro; the folder installed tools 11.16.1 and `mendix` typings 11.17) (no Dojo, no Mendix 10 support).
Every API choice below must be checked against the Studio Pro 11 Pluggable Widgets API docs
(https://docs.mendix.com/apidocs-mxsdk/apidocs/pluggable-widgets-property-types/ and the Client APIs pages)
and the `mendix` 11.x typings in `node_modules/mendix/index.d.ts`. Verified so far: `association` property
with `selectableObjects` (required), `onChange`, `<associationTypes>` → client receives `ReferenceValue`
(`ModifiableValue<ObjectItem>`); `ListValue.setLimit`; `EditableValue.universe` and `formatter`. A single-select combo box whose search
tolerates typos, missing diacritics and abbreviations ("lodz" finds "Łódź", "warszwa" finds "Warszawa",
"kra sp" finds "Kraków Sp. z o.o."). Matching runs in the browser over the loaded options.

Answers Mendix Idea Portal idea 4531 "Add fuzzy search (approximate string matching) to the combo box and
filter widgets" (41 votes, open).

## Scope v1

- Sources: **association (Reference)** with a selectable-objects data source, and **enumeration attribute**.
- Single select only. (Reference sets and multi-select were added in phase 2, see below.)
- Client-side fuzzy ranking over at most `maxLoaded` options (default 1000). Documented limitation:
  Mendix data sources can only filter server-side with contains/starts-with, so very large lists are
  out of scope.

## Toolchain

Same as `Widgets/DynamicDataGrid2/dynamicDataGrid2`: `@mendix/pluggable-widgets-tools` ^11.6 (11.8.1
installed there, `mendix` typings 11.10), React 19, TypeScript. `package.xml` / marketplace metadata must
state the minimum Studio Pro 11.x version once it is confirmed in Studio Pro, jest + @testing-library/react (bundled with the tools).
Run tests with `pluggable-widgets-tools test:unit:web`.

- Widget name `EnhancedComboBox`, npm package `enhancedcombobox`, `packagePath` `fuzzy` (placeholder: the
  organisation namespace must be decided before the first Marketplace release, because changing it
  later breaks upgrades in apps).
- License Apache-2.0. `author` left as `TODO`.

## Files

```
src/
  EnhancedComboBox.xml              widget definition
  EnhancedComboBox.tsx              Mendix adapter (props -> options -> UI)
  EnhancedComboBox.editorConfig.ts  hide properties per source, validation in Studio Pro
  EnhancedComboBox.editorPreview.tsx  static design-mode preview
  package.xml
  fuzzy/normalize.ts             1:1 character normalisation
  fuzzy/fuzzyMatch.ts            scoring + match ranges
  fuzzy/rank.ts                  rank a list of options
  components/EnhancedComboBoxUI.tsx pure React UI, no Mendix imports
  components/Highlight.tsx       <mark> rendering of match ranges
  ui/EnhancedComboBox.scss
  __tests__/...
demo/                            standalone browser demo of EnhancedComboBoxUI (no Mendix needed)
```

The split matters: `fuzzy/*` and `components/*` never import `mendix`, so they are unit-tested and used by
the demo directly.

## Widget XML (properties)

`needsEntityContext="true"`, `offlineCapable="true"`, `pluginWidget="true"`, `supportedPlatform="Web"`.

Group **General / Data source**
- `source` enumeration `association` | `enumeration`, default `association`.
- `reference` type `association`, `<associationTypes><associationType name="Reference"/></associationTypes>`,
  `selectableObjects="optionsSource"`, `onChange="onChangeAction"`, required false.
- `optionsSource` type `datasource`, `isList="true"`, required false.
- `optionCaption` type `expression`, `dataSource="optionsSource"`, returnType String, required false.
- `optionSearchText` type `expression`, `dataSource="optionsSource"`, returnType String, required false.
  Extra searchable text (e.g. code + name). When empty, the caption is searched.
- `enumAttribute` type `attribute`, attributeType `Enum`, `onChange="onChangeAction"`, required false.

Group **General / Texts**
- `placeholder` textTemplate, default "Search...".
- `noResultsText` textTemplate, default "No results".
- `loadingText` textTemplate, default "Loading...".

Group **General / Footer**
- `showFooter` boolean, default false.
- `menuFooterContent` widgets, required false (hidden in Studio Pro when `showFooter` is off).

Group **Editability**
- `readOnlyStyle` enumeration `bordered` (Control) | `text` (Content only), default `text`.

Group **Search**
- `fuzziness` enumeration `strict` | `normal` | `loose`, default `normal`.
- `maxResults` integer, default 50 (max rendered rows).
- `maxLoaded` integer, default 1000 (`optionsSource.setLimit`).
- `highlightMatches` boolean, default true.
- `clearable` boolean, default true.

Group **Events**: `onChangeAction` type `action`, required false. The platform runs it automatically
because it is wired through the `onChange` attribute of `reference` / `enumAttribute`.
Also `onEnterAction` and `onLeaveAction` (type `action`, required false), run when `canExecute` on input focus / blur.

Group **Accessibility**
- `ariaRequired` expression (Boolean), default `false` → `aria-required`.
- `ariaLabel` textTemplate, optional → `aria-label` only when not empty.
- `clearButtonAriaLabel` textTemplate, default "Clear selection".
- `a11ySelectedValue` ("Selected value:"), `a11yOptionsAvailable` ("Number of options available:"), `a11yInstructions` ("Use up and down arrow keys to navigate. Press Enter to select."): textTemplates for the live region (`role="status"`, class `enhanced-combobox__sr-only`), filled only while the list is open.

System properties: `Label`, `Visibility`, `Editability`, in the General tab groups of the same name (as in the official widget). `Name` and Tab index are added by Studio Pro's own Common tab. The dialog layout (tabs, groups, order) and the text rules are in `docs/PROPERTIES-LAYOUT.md`, and a test parses the XML against that file.

Text rule: every `<caption>`, `<description>` and translation is one line. The `*.xml` override in `prettier.config.js` (`printWidth: 10000`) stops Prettier from wrapping them, because Studio Pro shows every line break and indentation. A test checks the source XML (and `dist/tmp/widgets/EnhancedComboBox.xml` when it exists).

## Phase 1 (v2): database source and server search

Spec: `docs/SPEC-v2.md`. Code:
- `src/data/buildFilter.ts`: pure filter-tree builders (`and(or(contains...))`, lookup `equals`); the Mendix builders are injected, so tests and the demo use fakes.
- `src/data/useServerSearch.ts`: `planLoad` (pure: which filter and limit the datasource should have), and the hook that applies it in effects only, debounces the query, pages, and decides auto mode once. The applied filter is tracked by a string key, never by object identity.
- `src/data/valueTypes.ts`: target kind detection (`EditableValue` has no `type`: `universe` means Enum, `formatter.type === "number"` means Integer/Long) and the type-pair rules.
- `EnhancedComboBox.tsx`: caption per `captionType`, value lookup and per-value caption cache (state, not a ref), writes (String, Big, Enum, selection), custom editability.
- `EnhancedComboBoxUI.tsx` got optional props `selectedCaption`, `onOpenChange`, `onQueryChange`, `onScrollEnd`, `moreResultsText`, `pagedBrowsing`. It keeps ranking whatever options it gets. While loading, existing rows stay and a loading row is added.

Datasource rules: read-only loads nothing; closed list, database: lookup (`limit 1`) only when the value's caption is not cached, else `limit 0`; open: client/pending `maxLoaded` without filter, server `pageSize` without text or `maxLoaded` with the server filter. The XML object list `searchAttributes` uses `dataSource="../optionsSource"` for its child attribute.

## Phase 3 and 4 (v2): sources, custom content, filter types

Spec: `docs/SPEC-v2.md` (phases 3 and 4, with the differences). Code:
- `EnhancedComboBox.xml`: `source` also `boolean` and `static`; `booleanAttribute`, `staticAttribute`, object list `staticValues` (`staticValue` with `<returnType assignableTo="../staticAttribute" />`, `staticCaption`, `staticCustomContent`); `customContentType` and `customContent` (`dataSource="optionsSource"`); `filterType`; `onFilterInputAction` with `<actionVariable key="filterInput" type="String">`; `loadingType`; `a11yNoOptions`. New properties are not `required`, so old instances stay valid; `check()` reports what is missing.
- `src/data/staticValues.ts`: `staticKey` (typed key: Date by time stamp, Big by `toString()`), `buildStaticOptions` (ids `static:<key>`, `#n` only for a repeated value, rows without a value skipped), `staticSelectedId`. The container derives the selected option from the attribute on every render (no stored id), which is why an external clear works.
- `src/fuzzy/plainMatch.ts` and `rankPlain` in `rank.ts`: the Contains and Starts with matching (normalised, whole query, original order, one range for highlighting). `buildFilter.ts` has `firstTokenStartsWith` (server `startsWith` for the first word, optional builder), `planLoad` has `filterType` in its key, and `useServerSearch` does not need a search attribute for filter type None.
- `EnhancedComboBox.tsx`: `contentOf(item)` (custom content, never throws), static and boolean branches next to enumeration in `configured`, `editable`, `options`, `onSelect`, `selectedId`; the filter input action (debounced effect, ref to the action, `sentText` guard so it never runs on mount; the debounce is `filterDebounce`); `clearable` is forced off for Boolean values.
- `EnhancedComboBoxUI.tsx`: `ComboOption.content`, `filterType`, `customContentSelected`, `loadingType`, `a11yNoOptions`. Selected content is an `aria-hidden` overlay over the input (`pointer-events: none`) while the input text is made transparent, the input value stays the caption. Filter type None makes the input `readOnly` (`aria-autocomplete="none"`), Enter and Space open the closed list. Skeleton rows are `li role="presentation" aria-hidden` (at most 5) plus a screen reader only loading text.
- `EnhancedComboBox.editorConfig.ts`: one `hide` set computed from source, custom content type and filter type; `hideProperties` also walks the rows of object lists (`objects[].properties`) so `staticCustomContent` can be hidden; `check()` covers boolean, static (attribute, empty list, empty and duplicate values, empty captions, missing custom content) and custom content widgets; `getPreview` shows a second grey line for the Boolean and static sources.
- `ui/EnhancedComboBox.scss`: classes for the new elements and the Atlas design property classes (README, "Design properties").

## Phase 2 (v2): multiple selection

Spec: `docs/SPEC-v2.md` (phase 2, with the differences). Code:
- `EnhancedComboBox.xml`: `reference` also takes `ReferenceSet`, `itemSelection` also `Multi`; new group "Multiple selection" (`selectionMethod`, `selectedItemsStyle`, `selectAllButton`, `selectAllButtonCaption`, `selectedItemsSorting`) and two Accessibility texts (`removeValueAriaLabel`, `a11yNoOptionsSelected`). The generated `typings/EnhancedComboBoxProps.d.ts` therefore has `ReferenceValue | ReferenceSetValue` and `SelectionSingleValue | SelectionMultiValue`.
- `EnhancedComboBox.tsx`: `multi` is derived from `reference.type === "ReferenceSet"` or `itemSelection.type === "Multi"` (a Multi selection ignores target/value). `selectedObjects` (reference set value or `selection`) become `selectedItems` (id + caption, evaluated with `captionOf`, also for objects outside the loaded rows). `onSelectionChange(ids)` resolves ids from the loaded rows plus the current selection (so unloaded selected objects survive) and writes `reference.setValue(ObjectItem[])` or `itemSelection.setSelection(ObjectItem[])`. The single paths use `singleReference` / `singleSelection` and are unchanged.
- `EnhancedComboBoxUI.tsx`: new optional props `multiple`, `selectedItems`, `onSelectionChange`, `selectionMethod`, `selectedItemsStyle`, `selectAllButton`, `selectAllButtonCaption`, `selectedItemsSorting`, `removeValueAriaLabel`, `a11yNoOptionsSelected`. In multi mode the UI owns no selection state: it computes the next id list and calls `onSelectionChange`. Row click ranks only the unselected options (selected ones leave the list); select all uses the full ranked list (`matchedIds`, not capped by `maxResults`). Labels are `span.enhanced-combobox__chip` with a `button.enhanced-combobox__chip-remove`; the option checkbox is the decorative `span.enhanced-combobox__checkbox` (`aria-hidden`), the state is carried by `aria-selected` on the `role="option"` and `aria-multiselectable` on the listbox.
- Keyboard in multi mode: Enter toggles, Space toggles only while the query is empty (otherwise a normal space), Backspace in an empty input removes the last item, Ctrl/Cmd+A toggles select all (empty query, list open). Text style keeps the joined captions as the input value while not typing; the text is selected on focus, click and after each toggle so typing replaces it, and text typed after the captions is taken as the query.
- `EnhancedComboBox.editorConfig.ts`: group hidden for enumeration and for database without Multi; database Multi hides target/value; `selectedItemsStyle` hidden for row click; `check()` rejects a Multi selection with target/value.

## Fuzzy matching

### Normalisation (`normalize.ts`)

`normalizeChar(c)` returns exactly **one** character, so indices in the normalised string equal indices in
the original and match ranges can be highlighted on the original text:
- lower-case;
- `c.normalize("NFD")` with combining marks (U+0300–U+036F) removed, take the first remaining char;
- explicit map for letters NFD does not decompose: `ł→l, đ→d, ø→o, ß→s, æ→a, œ→o, ı→i`;
- if the result is empty, keep the original lower-cased char.

`normalize(s)` maps every UTF-16 code unit with `normalizeChar`, so `normalize(s).length === s.length`.

### Scoring (`fuzzyMatch.ts`)

`fuzzyMatch(query, text, level): { score: number; ranges: Array<[start, endExclusive]> } | null`

- Query is normalised, trimmed and split on whitespace into tokens. Empty query: score 1, no ranges.
- **Every token must match** (AND). Final score = mean of the token scores, plus 0.05 if the tokens
  matched in query order. Ranges are merged and sorted.
- Words of the text = maximal runs of letters/digits (Unicode `\p{L}\p{N}`).
- Per token, the best of:
  1. **Substring**: 1.0 if it starts the text, 0.95 if it starts a word, 0.85 elsewhere.
  2. **Typo-tolerant word match**: compare the token with every word, and with the prefix of each word
     that has the token's length (so "warsz" still matches while typing). Distance = optimal string
     alignment (Damerau–Levenshtein with adjacent transpositions). Allowed edits:
     - strict: 0 (so this rule never fires)
     - normal: length ≤ 3 → 0, 4–6 → 1, ≥ 7 → 2
     - loose: normal + 1
     Score = 0.7 − 0.1 × edits (whole word) or 0.65 − 0.1 × edits (word prefix). Range = the matched word
     or prefix.
  3. **Subsequence** (only for tokens of length ≥ 2, not in strict): characters in order. Prefer chars at
     word starts (greedy with a word-start-first scan is fine). Score = 0.3 + 0.3 × (tokenLength / span),
     where span = last index − first index + 1. Ranges = each matched char (merged when adjacent).
     A word-start bonus of +0.05 if the first matched char starts a word.
- Return null when any token fails.

### Ranking (`rank.ts`)

`rank<T>(query, items: T[], getText: (t) => string, level, limit): Array<{ item: T; score; ranges }>`
- Empty query: all items in original order, no ranges, cut to `limit`.
- Otherwise: keep matches, sort by score desc, then shorter text first, then original index (stable).
- `getText` gives the searchable text. Ranges are only used for highlighting when the searched text is the
  caption itself; when `optionSearchText` is used, highlighting is skipped unless the caption also matches.
- Must handle 5,000 options × typical query in < 30 ms in Node (add a test that measures and asserts a
  generous bound, e.g. < 200 ms, so CI does not flake).

## UI (`EnhancedComboBoxUI.tsx`)

Props: `options: Array<{ id: string; caption: string; searchText?: string }>`, `selectedId?: string`,
`onSelect(id: string | undefined)`, `placeholder`, `noResultsText`, `readOnly`, `loading`, `maxResults`,
`highlightMatches`, `clearable`, `fuzziness`, `inputId`, `ariaLabelledBy?`, `validationMessage?`, `className?`,
`readOnlyStyle?`, `onEnter?`, `onLeave?`, `ariaRequired?`, `ariaLabel?`, `clearButtonAriaLabel?`, `loadingText?`,
`a11ySelectedValue?`, `a11yOptionsAvailable?`, `a11yInstructions?`, `footer?: ReactNode`.
The open list is a `div.enhanced-combobox__popup` holding the `ul[role=listbox]` and, when `footer` is set, a
`div.enhanced-combobox__footer` outside the listbox. Footer `mousedown` is prevented (the input keeps focus); a click
bubbling to the footer closes the list. In read-only "text" style the caption is a `span.enhanced-combobox__text` carrying the input id.

Behaviour, following the WAI-ARIA 1.2 combobox pattern with a listbox popup:
- `<input role="combobox" aria-autocomplete="list" aria-expanded aria-controls aria-activedescendant>`,
  `<ul role="listbox">`, `<li role="option" aria-selected id=...>`.
- Closed: input shows the selected caption. Typing opens the list and filters/ranks live.
- ArrowDown / ArrowUp: open and move the active option (wraps). Enter: select active option. Escape: close and
  restore the selected caption, with `stopPropagation` so a Mendix pop-up page is not closed too; with the list
  closed Escape is ignored by the widget (it never clears the value). Tab: close without changing.
  Home / End move within the list when open.
- Mouse: click on input opens; click on option selects; `mousedown` on options must `preventDefault` so the
  input does not blur first. Click outside closes and restores the caption.
- Clear button (×, `aria-label="Clear selection"`) when `clearable`, a value is selected and not read-only:
  calls `onSelect(undefined)`.
- Read-only: plain input with `readOnly`, no popup, no clear button.
- Loading: shows a "Loading..." row.
- No matches: a non-selectable row with `noResultsText`.
- Highlighting with `<mark class="enhanced-combobox__match">`.
- Active option scrolls into view (`scrollIntoView({ block: "nearest" })`, guarded because jsdom lacks it).
- Validation message rendered below as `<div class="alert alert-danger mx-validation-message">` (Atlas style).
- Debounce is not needed for ≤ 1000 options; ranking runs in `useMemo` on the query.

CSS: BEM classes `enhanced-combobox`, `__input` (also `form-control` for Atlas), `__clear`, `__list`,
`__option`, `__option--active`, `__option--selected`, `__match`, `__empty`. Popup absolutely positioned under
the input, `max-height: 320px; overflow-y: auto`, z-index 1000. Uses Atlas CSS variables with fallbacks.

## Adapter (`EnhancedComboBox.tsx`)

- `source === "association"`: options from `optionsSource.items`, `id = item.id`,
  `caption = optionCaption?.get(item).value ?? ""`, `searchText = optionSearchText?.get(item).value`.
  Selected = `reference.value?.id`. `onSelect(id)` → `reference.setValue(item | undefined)`.
  `useEffect` → `optionsSource.setLimit(maxLoaded)`. Loading when `optionsSource.status === "loading"`.
  Read-only = `reference.readOnly`. Validation = `reference.validation`.
- `source === "enumeration"`: options from `enumAttribute.universe` with caption
  `enumAttribute.formatter.format(key)`. Selected = `enumAttribute.value`. `onSelect` →
  `enumAttribute.setValue(key | undefined)`.
- Unavailable/missing configuration renders nothing harmful (empty, read-only).
- Label/aria: pass `props.id` as `inputId`.

## Editor config

- Hide `reference`, `optionsSource`, `optionCaption`, `optionSearchText` when source is enumeration; hide
  `enumAttribute` when source is association (`hidePropertiesIn` from the tools' `utils/PageEditorUtils` or a
  local helper).
- `check()`: association source needs `reference`, `optionsSource` and `optionCaption`; enumeration source needs
  `enumAttribute`; `maxResults` and `maxLoaded` must be > 0.
- `getPreview`: simple container structure; `editorPreview.tsx` renders a disabled input with the placeholder.

## Tests (jest, `test:unit:web`)

- `normalize`: length preserved for Polish, German, Nordic, Turkish samples; "Łódź" → "lodz".
- `fuzzyMatch`: "lodz"→"Łódź"; "warszwa"→"Warszawa" (normal yes, strict no); "wrsw" subsequence; "kra sp" →
  "Kraków Sp. z o.o." with two ranges; "xyz" → null; transposition "gdasnk" → "Gdańsk"; ranges point at the
  right original characters (slice the original string and compare).
- `rank`: exact > word-start > typo > subsequence order; stable ties; empty query keeps order; limit; perf.
- `EnhancedComboBoxUI` (RTL + user-event): opens on typing, keyboard navigation and Enter select, Escape
  restores, clear button, read-only has no popup, no-results row, aria attributes (`aria-expanded`,
  `aria-activedescendant`, `aria-selected`), highlight `<mark>` present. Multiple selection: toggle with the list
  staying open, row click hides selected, Enter/Space semantics, labels with remove buttons and Backspace, select
  all over filtered rows beyond `maxResults`, sorting, live region texts, read-only rendering. Container tests: reference
  set and database Multi writes (unloaded selected objects kept), single `Reference` unchanged. `editorConfig` tests:
  visibility and `check()`. Phases 3 and 4: `plainMatch`, `staticValues`, filter type plan and hook tests, UI tests for custom content, filter types (including the keyboard for None), skeleton and `a11yNoOptions`, container tests for the Boolean and static sources (external clear, Decimal, DateTime, custom content), server `startsWith`, the filter input action with fake timers, editorConfig tests for the new sources (also the rows of the object list), and an XML test that parses `src/EnhancedComboBox.xml`, compares tabs/groups/keys with `docs/PROPERTIES-LAYOUT.md` and asserts one-line texts.

## Demo (`demo/`)

Standalone page that renders `EnhancedComboBoxUI` without Mendix, bundled with the rollup + plugins that ship with
the tools (no new dependencies):
- cards for static values with custom content (switch yes / listItem / no), Boolean, and a filter type switcher (fuzzy / contains / startsWith / none, spinner or skeleton);
- three examples: Polish cities (~100), companies with legal suffixes (~200), 5,000 generated products with a
  code in `searchText`;
- a fuzziness switch (strict / normal / loose) and a "try these" list of queries;
- a timing line showing the ranking time of the last keystroke;
- a "Multiple selection: tags / cities (many-to-many)" card with switches for labels/text, checkbox/row click and sorting, plus select all;
- `npm run demo` builds `demo/dist/demo.js`; `npm run demo:serve` serves `demo/` on port 5180 (small Node
  static server script, no dependency).
