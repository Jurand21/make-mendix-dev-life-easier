# Enhanced Combo Box

A single- and multi-select combo box for Mendix whose search tolerates typos, missing diacritics and abbreviations.
Typing `lodz` finds "Łódź", `warszwa` finds "Warszawa" and `kra sp` finds "Kraków Sp. z o.o.".

Answers Mendix Idea Portal idea 4531, "Add fuzzy search (approximate string matching) to the combo box and filter widgets".

## Compatibility

- Mendix Studio Pro **11**, React client only (no Dojo client, no Mendix 10 or earlier). Built against the `mendix` 11.17 typings with pluggable-widgets-tools 11.16. Tested with Studio Pro 11.12.6. Earlier 11.x versions are not tested.
- Web only. The widget is marked as offline capable, but it is not tested in an offline app.

## Features

- Fuzzy ranking with typo tolerance (adjacent transpositions count as one edit), diacritic-insensitive matching
  (`ł`, `ø`, `ß`, `æ`, `œ`, `đ`, `ı` included), multi-word queries and abbreviations such as `wrsw` for "Warszawa".
- Matched characters are highlighted in the list.
- Keyboard accessible (WAI-ARIA 1.2 combobox with listbox popup): arrow keys, Home/End, Enter, Escape, Tab.
- Sources: an association (reference) with a selectable-objects data source, an enumeration attribute, a **database source** whose value is stored in a String, Integer, Long or Enum attribute (or only shared through a selection), a **Boolean** attribute, or a list of **static values** (String, Enum, Integer, Long, Boolean, DateTime, Decimal).
- **Custom content**: widgets inside the options (and for the selected value), while search still uses the caption.
- **Filter types**: fuzzy (default), contains, starts with, or none (a plain dropdown).
- **On filter input change** action, spinner or skeleton loading, a configurable screen reader text for an empty list.
- **Multiple selection** for many-to-many associations (reference set) and for a database source with a Multi selection: checkboxes or row click, labels with real remove buttons, select all, sorting of the selected items.
- Large tables: hybrid search. The server narrows the candidates over several attributes, the browser ranks them with typo tolerance and highlights the matches.
- Optional separate search text, for example a code plus the name.
- Standard Mendix validation message and read-only/editability handling.

## Configuration

The properties dialog follows the layout of the official Combo Box 2.5.0 (details and rules in `docs/PROPERTIES-LAYOUT.md`): tabs **General**, **Search**, **Events**, **Accessibility** and **Advanced**. Studio Pro adds the Common tab (Name, Tab index) itself. The full list of properties is in "Property reference" at the end of this section. The sections below explain how they work.

### General tab

#### Data source

`Source` chooses where the options come from. Existing instances keep their source, because every new property has a default.

| Source | Options come from | Value is stored in |
| --- | --- | --- |
| Association | A data source of selectable objects | A reference or reference set |
| Enumeration | The enumeration of the attribute | An Enum attribute |
| Database | A data source of selectable objects | A String, Integer, Long or Enum attribute (Store value), or only a selection |
| Boolean | `true` and `false` | A Boolean attribute |
| Static | A list of values written by hand | A String, Enum, Integer, Long, Boolean, DateTime or Decimal attribute |

### Source: association

| Property | Description |
| --- | --- |
| Association | Reference (one object) or **reference set** (many-to-many, several objects). The widget detects the type at runtime; a reference set switches on multiple selection (see below). |
| Selectable objects | Data source with the objects to choose from. |
| Option caption | Expression with the text shown for each option. Required. |
| Option search text | Optional expression. When set, this text is searched **instead of** the caption (include the caption in it if you want both searchable). Highlighting is shown only where the caption itself matches. |

### Source: database

| Property | Description |
| --- | --- |
| Selectable objects | Data source with the objects to choose from. |
| Caption type / Option caption | Attribute (String) or expression. With an attribute caption, that attribute is also searched on the server when no search attributes are set. |
| Target attribute (Store value) | Attribute of the context object (String, Integer, Long or Enum) that receives the value. Leave empty to use the selection only. |
| Value attribute (Store value) | Attribute of the selectable object (String, Integer, Long or Enum) that is written to the target. Compatible pairs: String target takes String or Enum, Integer/Long target takes Integer or Long, Enum target takes Enum. An incompatible pair shows "Enhanced Combo Box: value attribute type X cannot be stored in target attribute type Y." in the validation area and nothing is written. An Enum target also refuses a key that is not in its enumeration. |
| Selection | Used without a target attribute: the selected object is shared with widgets that listen to this selection. **Single** or **Multi** (several objects, see Multiple selection). With a target it is kept in sync (Single only; with Multi the target and value attributes are ignored). |
| Editable (Default / Never / Conditionally) and Condition | Only without a target (with a target, the target's editability applies). Conditionally: editable only when the expression is true. |
| On selection | Runs when the selection changes (without a target). |

The current value is shown even when its object is not in the loaded rows: while the list is closed the widget
looks it up with `equals(valueAttribute, value)` and limit 1, and remembers the caption per value. Old values that no
longer exist show the formatted value of the target attribute.

### Source: enumeration

| Property | Description |
| --- | --- |
| Enumeration attribute | Attribute that stores the selected value. Captions come from the attribute's enumeration. |

### Source: boolean

| Property | Description |
| --- | --- |
| Boolean attribute | Attribute that stores the value. |

The options are `true` and `false`, in the order of the attribute's universe. Their captions come from the attribute formatter (`formatter.format(true)` and `formatter.format(false)`), so the captions configured in Studio Pro (or the translations) are shown. Fuzzy search, highlighting and the other filter types work on those captions. There is no clear button for a Boolean value (the official widget does the same), and "On change" runs when the attribute changes.

### Source: static

| Property | Description |
| --- | --- |
| Static values attribute | Attribute (String, Enum, Integer, Long, Boolean, DateTime or Decimal) that stores the value. |
| Static values | List of options: **Value** (an expression whose type follows the attribute, `assignableTo` the attribute), **Caption** (text template, also the searched text) and **Custom content** (widgets, used when Custom content is Yes or List items only). |

How it works:

- The value of the chosen option is written with `setValue`, a Big for Integer, Long and Decimal, a Date for DateTime. Clearing writes `undefined`. "On change" runs through the attribute.
- Options are matched to the attribute value by value (numbers by their numeric value, dates by their time stamp), never by position. The selected option is derived from the attribute on every render, so a value that is cleared or changed by a microflow or another widget is shown at once. (The official widget keeps its own "current id" and misses this.)
- The option ids are stable: `static:<typed value>`, for example `static:s:red`. Only a value that is configured twice gets a `#2`, `#3` suffix on the later rows; the suffix then depends on the row order. A row whose value expression is empty is skipped.
- Fuzzy ranking applies to static values as well (the official widget never re-ranks them), so `gren` puts "Green" before "Greenish". The caption is searched. Empty list: the list shows the no results text.
- Clear button: not shown when the attribute is Boolean. An empty String value counts as no value.

### Caption and custom content

| Property | Default | Description |
| --- | --- | --- |
| Caption type (`captionType`) | Expression | Association and database: attribute (String) or expression. |
| Caption attribute / Caption expression | | The text of each option. |
| Custom content (`customContentType`) | No | **No**: captions only. **List items only**: the widgets are shown in the list, the selected value shows the caption. **Yes**: the widgets are shown in the list and for the selected value. |
| Custom content widgets (`customContent`) | | Association and database: widgets with the data source "Selectable objects". Static values use the Custom content of each static value instead. |

Details:

- "Yes" renders the content of the selected option inside the control while you are not typing (single selection). The input keeps the caption as its value, so screen readers and forms still see the text. As soon as you type, the typed text replaces the content. Multiple selection keeps text captions in its labels and text.
- Search always uses the caption (or the search text). Highlighting is not applied inside custom content. The option gets `aria-label` = caption so the accessible name stays a plain text.
- Association: the content of the selected object is rendered from the loaded rows; if the object is not among them (server mode, closed list) it asks the data source for it, and shows the caption when that is not possible.
- A widget that throws is caught and the caption is shown instead.

### Multiple selection (reference set, database Multi)

Multiple selection is on when the association is a **reference set**, or when the database source has a **Multi**
selection and no target attribute. The widget detects it at runtime (`reference.type === "ReferenceSet"`,
`itemSelection.type === "Multi"`), so existing single-select instances keep working with the defaults. In Studio Pro the
group "Multiple selection" is visible for the association source (the editor cannot tell the association type, so
the descriptions say "Only for reference sets / Multi selection") and, for the database source, only when the
selection is Multi.

| Property | Default | Description |
| --- | --- | --- |
| Selection method (`selectionMethod`) | Checkbox | Checkbox: every option shows a checkbox and stays in the list. Row click: selected options leave the list and are shown as labels (the style is forced to Labels). |
| Show selected items as (`selectedItemsStyle`) | Text | Text: captions separated by commas in the input. Labels: a label per object before the input, each with a remove button (a real `<button>`, reachable with Tab, named by "Remove value aria label" plus the caption). |
| Show select all (`selectAllButton`) | false | A button above the options, labelled "Select all (N)" where N is the number of options matching the current search. It selects **all matches**, not only the rendered rows (Max results does not limit it) and keeps objects that are selected but not matching. With checkbox selection it toggles (when every match is selected it deselects them again); with row click it only adds. Keyboard: Ctrl+A (Cmd+A) with the list open and no text typed. |
| Caption for select all (`selectAllButtonCaption`) | Select all | Text of the button. |
| Sort selected items (`selectedItemsSorting`) | Default | Caption: the selected captions or labels are shown alphabetically (locale aware). Default: in the order of the association / selection. |
| Remove value aria label (`removeValueAriaLabel`, Accessibility) | Remove value | Accessible name of a label's remove button; the caption is appended ("Remove value Poland"). |
| No options selected text (`a11yNoOptionsSelected`, Accessibility) | No options selected. | Live region text when nothing is selected. |

Behaviour:

- The list stays open after toggling an option and the typed text is cleared. The live region announces "Selected value: a, b, c." (or the no-options text), the option count and the instructions.
- Enter toggles the active option. Space toggles it too, but only when no text is typed, so spaces inside a multi-word query still work. Backspace in an empty input removes the last selected item (text and labels style). The clear button clears the whole selection.
- Fuzzy ranking, highlighting, server search and diacritic variants work as in single selection.
- Writing: a reference set receives the whole new `ObjectItem[]` through `setValue`; a Multi selection through `setSelection`. Selected objects that are not in the loaded rows (server mode, filtering, `Max loaded options`) are kept: they are taken from the current value, and their captions are evaluated with the caption attribute/expression. The widget never loads them separately.
- Read-only: Content only shows the joined captions as text. Control shows them in a read-only input (labels style shows labels without remove buttons).

### Store value, texts, footer

See the Store value table under "Source: database". Texts and footer (General group):

- **Placeholder** (default "Search..."), **No results text** (default "No results"). **Clearable** (default Yes).
- **Show footer** (default No) and **Footer content**: widgets rendered below the options, also when nothing matches. A click inside the footer closes the list.

### Editability

Label, Conditional visibility and Editability are the usual Studio Pro groups. Below Editability: **Editable** and **Condition** (database source without a target only: with a target the editability of the target applies) and **Read-only style** (Control: a read-only input, Content only: the selected caption or custom content as plain text).

### Search tab

#### Matching

| Property | Default | Description |
| --- | --- | --- |
| Filter type (`filterType`) | Fuzzy | See the table below. |
| Fuzziness | Normal | Fuzzy only, see "Fuzziness levels". |
| Search text (`optionSearchText`) | | Association and database. Optional expression. When set, this text is searched **instead of** the caption (include the caption in it if you want both searchable). Highlighting is shown only where the caption itself matches. |
| Highlight matches | Yes | Wrap matched characters in `<mark class="enhanced-combobox__match">`. Not for custom content. |
| Max results | 50 | Maximum number of rows rendered in the list. Filter type **None** shows all loaded options, because the user cannot type to reach the rest. |

Filter types:

| Filter type | Client matching | Server search (lazy sources) |
| --- | --- | --- |
| **Fuzzy** (default, ours) | Ranked, typo tolerant, diacritic-insensitive, abbreviations | AND across words, OR across attributes, `contains` on the first N characters of each word (see Server search) |
| **Contains** | The whole typed text must occur in the caption (or search text), ignoring case and diacritics, no typo tolerance. Original order, highlighted. | Same filter as fuzzy (it only gives candidates, the browser then applies Contains) |
| **Starts with** | The caption must **begin** with the typed text, ignoring case and diacritics. Original order, highlighted. This is a prefix of the whole text, not of "any word" as in the official widget, and it matches the server. | The first word uses the server `startsWith` builder (OR across search attributes), the other words `contains`. Falls back to `contains` when the builder is not available |
| **None** | No filtering: a plain dropdown. The input is read-only (`aria-autocomplete="none"`, pointer cursor). The list opens on click (a second click closes it), Arrow Down/Up, Enter and Space; Space and Enter choose, Escape and Tab close. Nothing is typed, so there is no query, no server search and no filter input action. | Paging only (Page size), no search attribute needed |

With Contains and Starts with the options are not re-ranked: they keep the data source order, as in the official widget's exact modes.

#### Server search

| Property | Default | Description |
| --- | --- | --- |
| Search attributes | | String attributes searched on the server. Every word must match at least one attribute (AND across words, OR across attributes). When empty and the caption type is attribute, the caption attribute is used. Attributes that cannot be filtered (calculated attributes) are skipped; if none is left the widget falls back to client mode and writes one `console.warn`. With an expression caption, add search attributes to use server mode. |
| Server word length | 3 | The server filter uses only the first N characters of each word (0 = the whole word). This tolerates typos and missing endings: `warszwa` searches `war`. |
| Diacritic-tolerant server search | Yes | For each word the filter also tries the accented spellings of its letters (`lod` also searches `łód`, `sla` also searches `śla`), at most 32 variants per word. If the server returns nothing, the search is retried once with the first 2 letters of each word, and the browser ranks the candidates (`wrclw` finds Wrocław). Turn it off to get the plain server filter. |
| Search delay (ms) | 200 | Wait after the last keystroke before the server filter is set and before the filter input action runs. The limit is reset to Max loaded options when a text filter is set and to Page size when it is cleared. |

#### Polish (or any diacritic) data and server search

The server filter is a plain `contains`: it is diacritic-sensitive and not typo-tolerant. With **Diacritic-tolerant
server search** on (the default) the widget compensates in two ways:

- **Spelling variants.** Each ASCII letter of the word prefix is replaced by itself and its accented forms (Polish
  first, plus common Central-European letters such as `á ä č ě é í ň ö ř š ť ú ů ü ý ž ď`), and the filter ORs the
  variants. `lodz` finds "Łódź", `slaskie` finds "śląskie". A letter you typed with a diacritic is not expanded. There
  are at most 32 variants per word; for long prefixes the prefix used for the variants is shortened (never below 2
  letters).
- **Zero-result retry.** When the server returns no objects, the widget retries once with the first 2 letters of each
  word (still with variants). The browser ranking then finds the typo: `wrclw` searches `wr` and ranks Wrocław first.
  The retry is not repeated and is reset when the text changes.
- **Too many matches.** When the word prefixes find more rows than Max loaded options, the widget searches again with
  the whole words you typed (still with spelling variants), so typing more letters really narrows the result. When
  the whole words find nothing (a typo after the prefix), it goes back to the prefix search.

This is partial: the variants cover the typed prefix only, and a typo inside the first letters of a word that is not
fixed by the 2-letter retry can still find nothing. The browser ranking only works on the candidates the server returned.
In client mode, or in auto mode with a table that fits in Max loaded options, there is no such loss. For huge tables the
most robust option is still a **normalized search attribute** on the entity (for example lower-case text with the
diacritics removed, such as `lodz` for "Łódź"), filled in a before-commit microflow and added to **Search attributes**.

### Events tab

- **On change** runs after the selection changes. It is wired to the association or attribute, so Mendix runs it automatically (all sources).
- **On selection** (database source without a target) runs when the selection changes. It is wired to the selection.
- **On enter** runs when the input gains focus.
- **On leave** runs when the input loses focus. Moving to the clear button or into the footer does not count as leaving.
- **On filter input change** (`onFilterInputAction`) runs with the typed text in the action variable **Filter input** (`filterInput`, String): `execute({ filterInput })`. It runs after **Search delay (ms)** (0 = at once), never when the widget mounts or the list opens, once per change of the text, and once with an empty text when the text is cleared or the list closes after typing. It respects `canExecute`. Not available with filter type None. In Studio Pro, use the variable `$filterInput` in the argument of a microflow or nanoflow parameter.

### Accessibility tab

| Property | Default | Description |
| --- | --- | --- |
| Required | false | Expression; sets `aria-required` on the input. |
| Aria label | | Sets `aria-label` on the input when not empty. The widget label normally names the input. |
| Clear button label | Clear selection | Accessible name of the clear button. |
| Remove value label | Remove value | Multiple selection with labels: accessible name of the remove buttons. |
| Selected value text | Selected value: | Screen reader text before the selected caption. |
| Options available text | Number of options available: | Screen reader text before the option count. |
| No options text (`a11yNoOptions`) | No options available. | Announced in the live region when the list is open, nothing is loading and there are 0 options (replaces the option count). |
| No options selected text | No options selected. | Multiple selection: live region text when nothing is selected. |
| Instructions text | Use up and down arrow keys to navigate. Press Enter to select. | Screen reader instructions. |

### Advanced tab

#### Performance (association and database)

| Property | Default | Description |
| --- | --- | --- |
| Loading mode | Auto | **Client**: load up to Max loaded options when the page opens and rank them in the browser (the behaviour of version 1). **Server**: when the list opens load one page; while typing set a server filter from the search attributes and load up to Max loaded options as candidates, then rank them in the browser. **Auto**: the first time the list opens it loads Max loaded options; if the data source has no more objects the widget stays in client mode for its whole life, otherwise it switches to server mode. The decision is made once per widget. |
| Max loaded options | 1000 | Candidate cap: the data source is limited to this many objects, which are ranked in the browser. |
| Server search page size | 100 | Server mode, no text: objects loaded when the list opens. Scrolling to the end loads one more page. |
| Loading type (`loadingType`) | Spinner | **Spinner**: a small spinner plus the loading text. **Skeleton**: at most 5 grey rows (2 below options that are already loaded). The rows are `aria-hidden` and `role="presentation"`, the list keeps `aria-busy`, and the loading text stays available to screen readers only. Animations stop with `prefers-reduced-motion`. |

Read-only widgets load nothing, except one object to show the caption of a stored value (database source with
**Store value**). The list is loaded when it opens (server and auto mode) or when the page opens
(client mode and association). When the server has more matches than Max loaded options, the "More results" hint is shown.

#### Multiple selection and texts

**Sort selected items** (`selectedItemsSorting`) is described under Multiple selection. Texts: **Loading text** (default "Loading...") and **More results text** (default "Showing the best [count] matches. Keep typing to narrow down.", `[count]` = rows shown; shown below the list when the server has more matches than were loaded).

### Design properties

Pluggable widgets cannot ship Atlas design properties inside the `.mpk`. Atlas reads them from a `design-properties.json` in a theme module (`themesource/<yourmodule>/web/design-properties.json`, merged with the one of Atlas), keyed by the **widget id**. The classes are already part of the widget CSS (`src/ui/EnhancedComboBox.scss`), so only the JSON is needed. Add this to a theme module's `design-properties.json`:

```json
{
    "mxdevease.enhancedcombobox.EnhancedComboBox": [
        {
            "name": "Hide background",
            "type": "Toggle",
            "description": "Makes the background of the input transparent.",
            "class": "enhanced-combobox-no-background"
        },
        {
            "name": "Color",
            "type": "Dropdown",
            "description": "Colors the text and the border of the input.",
            "options": [
                { "name": "Primary", "class": "enhanced-combobox-color-primary" },
                { "name": "Success", "class": "enhanced-combobox-color-success" },
                { "name": "Warning", "class": "enhanced-combobox-color-warning" },
                { "name": "Danger", "class": "enhanced-combobox-color-danger" }
            ]
        }
    ]
}
```

The matching SCSS (already in `src/ui/EnhancedComboBox.scss`, shown here for reference):

```scss
.enhanced-combobox-no-background {
    .enhanced-combobox__input,
    .enhanced-combobox__control--labels,
    .enhanced-combobox__selected-content {
        background: transparent;
    }
}

.enhanced-combobox-color-primary { --enhanced-combobox-color: var(--brand-primary, #264ae5); }
.enhanced-combobox-color-success { --enhanced-combobox-color: var(--brand-success, #3cb33d); }
.enhanced-combobox-color-warning { --enhanced-combobox-color: var(--brand-warning, #f99b1d); }
.enhanced-combobox-color-danger  { --enhanced-combobox-color: var(--brand-danger, #e33f4e); }
// the four color classes then set color and border-color of the input and the label control
```

Because the widget has a Label property, Mendix puts the chosen classes on the wrapper around the label and the widget, not on `.enhanced-combobox`. The selectors therefore target descendants.

### Property reference

Generated from `src/EnhancedComboBox.xml`, in the order of the dialog. Nested keys of object lists (`staticValue`, `staticCaption`, `staticCustomContent`; `attribute` of Search attributes) are described above.

#### General tab

**Data source**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Source | `source` | enumeration | association | Where the options come from: an association, an enumeration, a database data source, a Boolean attribute or a list of static values. |
| Association | `reference` | association |  | The reference or reference set that stores the selection. A reference set allows multiple selection. |
| Selectable objects | `optionsSource` | datasource (list) |  | The objects the user can choose from. At most "Max loaded options" of them are ranked in the browser. |
| Selection | `itemSelection` | selection |  | Database source without a target attribute: the selection that is shared with widgets listening to it. A multi selection allows several objects. |
| Enumeration attribute | `enumAttribute` | attribute |  | The enumeration attribute that stores the selected value. |
| Boolean attribute | `booleanAttribute` | attribute |  | The Boolean attribute that stores the selected value. The options are true and false, with the captions of the attribute. |
| Static values attribute | `staticAttribute` | attribute |  | The attribute that stores the value of the selected static option. |
| Static values | `staticValues` | object (list) |  | The options defined by hand. The value of the chosen option is written to the static values attribute. |

**Caption**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Caption type | `captionType` | enumeration | expression | Use an attribute or an expression as the caption of each option. |
| Caption attribute | `optionCaptionAttribute` | attribute |  | The String attribute shown as the caption of each option. It is also searched on the server. |
| Caption expression | `optionCaption` | expression |  | The expression that gives the caption of each option. |
| Custom content | `customContentType` | enumeration | no | Yes: widgets in the list and in the selected value. List items only: widgets in the list, the selected value shows the caption. No: captions only. Matches are not highlighted in custom content. |
| Custom content widgets | `customContent` | widgets |  | The widgets shown for each option. The caption is still used for searching and for multiple selection labels. |

**Store value**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Target attribute | `targetAttribute` | attribute |  | Database source: the attribute of the context object that stores the value of the selected object. |
| Value attribute | `valueAttribute` | attribute |  | Database source: the attribute of the selectable object that is written to the target attribute. |

**General**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Placeholder | `placeholder` | textTemplate | Search... | The text shown in the empty input. |
| No results text | `noResultsText` | textTemplate | No results | The text shown in the list when no option matches. |
| Clearable | `clearable` | boolean | true | Shows a button that clears the selection. It is never shown for Boolean values. |
| Show footer | `showFooter` | boolean | false | Shows custom content below the list of options, for example an "Add new" button. |
| Footer content | `menuFooterContent` | widgets |  | The widgets shown below the list. A click inside the footer closes the list. |

**Multiple selection**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Selection method | `selectionMethod` | enumeration | checkbox | Only for reference sets and multi selections. Checkbox: every option has a checkbox and the list stays open. Row click: selected options leave the list and are shown as labels. |
| Show selected items as | `selectedItemsStyle` | enumeration | text | Only for reference sets and multi selections. Text: the captions separated by commas in the input. Labels: one label with a remove button per selected object. Row click always uses labels. |
| Show select all | `selectAllButton` | boolean | false | Only for reference sets and multi selections. Shows a button above the options that selects every option matching the search. With checkbox selection it deselects them again. |
| Select all caption | `selectAllButtonCaption` | textTemplate | Select all | The text of the select all button. |

**Label**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| (system) Label | `Label` | system | | Provided by Studio Pro. |

**Conditional visibility**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| (system) Visibility | `Visibility` | system | | Provided by Studio Pro. |

**Editability**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| (system) Editability | `Editability` | system | | Provided by Studio Pro. |
| Editable | `customEditability` | enumeration | default | Database source without a target attribute: when the widget is editable. With a target attribute the editability of the target applies. |
| Condition | `customEditabilityExpression` | expression | false | The widget is editable only when this expression is true. |
| Read-only style | `readOnlyStyle` | enumeration | text | How the value is shown when the widget is read-only. |

#### Search tab

**Matching**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Filter type | `filterType` | enumeration | fuzzy | Fuzzy: ranks options and tolerates typos and abbreviations. Contains and Starts with: plain matching without regard to case and diacritics. None: a plain dropdown without typing. |
| Fuzziness | `fuzziness` | enumeration | normal | Strict: exact and partial words only. Normal: also tolerates typos and abbreviations. Loose: tolerates more typos. |
| Search text | `optionSearchText` | expression |  | Optional text that is searched instead of the caption, for example code and name. When empty, the caption is searched. |
| Highlight matches | `highlightMatches` | boolean | true | Highlights the matched characters in each caption. Custom content is never highlighted. |
| Max results | `maxResults` | integer | 50 | The maximum number of options shown in the list. |

**Server search**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Search attributes | `searchAttributes` | object (list) |  | The attributes searched on the server. Every word must match at least one attribute. When empty and the caption type is attribute, the caption attribute is used. |
| Server word length | `serverTokenLength` | integer | 3 | The server search uses only the first N characters of each word, which tolerates typos and missing endings. 0 uses the whole word. |
| Diacritic-tolerant server search | `diacriticVariants` | boolean | true | The server filter also tries accented spellings of the typed letters, at most 32 variants per word. When the server finds nothing, the search is retried once with the first 2 letters of each word. |
| Search delay (ms) | `filterDebounce` | integer | 200 | The milliseconds to wait after the last keystroke before searching on the server or running the filter input action. |

#### Events tab

**Events**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| On change | `onChangeAction` | action |  | Runs after the selection changes. |
| On selection | `onSelectionAction` | action |  | Database source without a target attribute: runs when the selection changes. |
| On enter | `onEnterAction` | action |  | Runs when the input gains focus. |
| On leave | `onLeaveAction` | action |  | Runs when the input loses focus. |
| On filter input change | `onFilterInputAction` | action |  | Runs after the typed text changes, after the search delay. The text is passed in the filter input variable. |

#### Accessibility tab

**Accessibility**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Required | `ariaRequired` | expression | false | Sets aria-required on the input. |

**Aria labels**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Aria label | `ariaLabel` | textTemplate |  | Sets aria-label on the input. Leave it empty when the widget label already names the input. |
| Clear button label | `clearButtonAriaLabel` | textTemplate | Clear selection | The accessible name of the clear button. |
| Remove value label | `removeValueAriaLabel` | textTemplate | Remove value | Multiple selection with labels: the accessible name of the remove button. The caption of the object is appended. |

**Status messages**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Selected value text | `a11ySelectedValue` | textTemplate | Selected value: | The screen reader text announced before the selected value. |
| Options available text | `a11yOptionsAvailable` | textTemplate | Number of options available: | The screen reader text announced before the number of options. |
| No options text | `a11yNoOptions` | textTemplate | No options available. | The screen reader text announced when the list is open and has no options. |
| No options selected text | `a11yNoOptionsSelected` | textTemplate | No options selected. | Multiple selection: the screen reader text announced when nothing is selected. |
| Instructions text | `a11yInstructions` | textTemplate | Use up and down arrow keys to navigate. Press Enter to select. | The screen reader instructions announced when the list opens. |

#### Advanced tab

**Performance**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Loading mode | `loadingMode` | enumeration | auto | Client: load up to "Max loaded options" and rank them in the browser. Server: search on the server, then rank the candidates in the browser. Auto: client when everything fits, otherwise server. |
| Max loaded options | `maxLoaded` | integer | 1000 | The maximum number of objects loaded from the data source and ranked in the browser. |
| Server search page size | `pageSize` | integer | 100 | Server mode: the number of objects loaded when the list opens. Scrolling to the end of the list loads one more page. |
| Loading type | `loadingType` | enumeration | spinner | What the list shows while options are loading: a spinner with the loading text, or at most 5 skeleton rows. |

**Multiple selection**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Sort selected items | `selectedItemsSorting` | enumeration | none | Only for reference sets and multi selections. Caption: selected items are sorted alphabetically. Default: in the order of the association or selection. |

**Texts**

| Caption | Key | Type | Default | Description |
| --- | --- | --- | --- | --- |
| Loading text | `loadingText` | textTemplate | Loading... | The text shown in the list while the options are loading. |
| More results text | `moreResultsText` | textTemplate | Showing the best [count] matches. Keep typing to narrow down. | The hint below the list when the server has more matches than are shown. [count] is replaced by the number of rows shown. |


## Fuzziness levels

Every whitespace-separated word of the query must match (AND). Each word is matched as a substring (best), as a
typo of a whole word or word prefix, or as a subsequence of characters (abbreviation).

| Level | Substring | Typos (edits allowed) | Subsequence |
| --- | --- | --- | --- |
| Strict | yes | none | no |
| Normal | yes | up to 3 letters: 0, 4 to 6 letters: 1, 7 or more letters: 2 | yes (2+ letters) |
| Loose | yes | Normal plus 1 | yes (2+ letters) |

Results are ordered by score: match at the start of the text, then at the start of a word, then inside a word,
then typos, then abbreviations. Ties are broken by shorter text, then by the original order.

## Keyboard

| Key | Action |
| --- | --- |
| Arrow Down / Up | Open the list, move the active option (wraps). |
| Home / End | First / last option while the list is open. |
| Enter | Select the active option. With multiple selection: toggle it (the list stays open). |
| Space | Multiple selection: toggle the active option, only while no text is typed. |
| Backspace | Multiple selection: in an empty input, remove the last selected item. Single selection: in an empty input, clear the value (delete the text first, then press the key again). |
| Delete | Single selection: in an empty input, clear the value. |
| Ctrl+A / Cmd+A | Multiple selection with select all: select (or deselect) all matching options, list open and no text typed. |
| Escape | Close the list and restore the selected caption. The key does not reach the page while the list is open, so a pop-up page stays open. With the list closed, Escape is left to the page and never clears the value. |
| Tab | Close without changing the selection. |

Filter type **None**: the input is read-only. Enter and Space open the closed list (Arrow Down/Up too); with the list open Enter and Space choose the active option, Escape and Tab close it, and a second click on the input closes it. Backspace or Delete clears the value at once.

The keyboard clears the value only when **Clearable** is on, and a held key does not clear it.

A visually hidden live region (`role="status"`, `aria-live="polite"`) announces, while the list is open, the selected value, the number of options available and the instructions. It is empty while the list is closed.

## Limitations

- Ranking is **client-side** over at most **Max loaded options** objects (default 1000). In client mode, options
  beyond the limit cannot be found. In server mode the server narrows the candidates first (see the Polish data note above).
- Multiple selection works on the loaded rows: select all selects every match among the loaded options (up to Max loaded options), not all rows on the server. Select all and the filter types work on the loaded options as well.
- The widget does not sort the data source: with an empty query the options appear in data source order.
- A selected object beyond the loaded limit is displayed on a best-effort basis (its caption is evaluated separately).
- Static values are matched by value: two rows with the same value select the first one. A row with an empty value expression is skipped.
- Custom content: matches are not highlighted inside it, and the content of the selected value is only shown for a single selection.
- Design properties need a `design-properties.json` in a theme module (see "Design properties").

## Development

```
npm install
npm test          # unit tests (jest, via pluggable-widgets-tools)
npm run lint
npm run release   # produces dist/<version>/mxdevease.EnhancedComboBox.mpk
npm run demo      # bundles demo/ without Mendix into demo/dist
npm run demo:serve  # serves demo/ on http://localhost:5180
```

The package namespace is `mxdevease`. Do not change it: a new widget ID breaks every page that already uses the widget.

## License

MIT, see [LICENSE](LICENSE).
