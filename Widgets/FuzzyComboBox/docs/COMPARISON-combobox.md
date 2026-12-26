# Enhanced Combo Box vs official Mendix Combo Box

Sources:
- the official widget `com.mendix.widget.web.Combobox`, version 2.5.0 (XML from the `.mpk` in the Studio Pro 11.12.6 test app);
- the documentation page https://docs.mendix.com/appstore/widgets/combobox/ (last modified 20.11.2026).

Status as of 16.12.2026.

## What we have that the official one does not

| Feature | Official Combo Box | Enhanced Combo Box |
| --- | --- | --- |
| Search with typos ("warszwa" → Warszawa) | no | yes (Damerau-Levenshtein) |
| Ignoring Polish characters ("lodz" → Łódź) | no | yes |
| Abbreviations ("wrclw" → Wrocław) | partly ("Contains (fuzzy)" is a subsequence, and it turns into exact contains with lazy loading) | yes, always |
| Several words in any order ("pol bud") | no | yes (AND across words) |
| Ranking by match quality | no (data source order) | yes |
| Highlighting matched letters | no | yes |
| Separate search text (e.g. code + name, region) | no | yes (`Option search text`) |
| Fuzziness level (strict / normal / loose) | no | yes |

## What we are missing compared with the official one

Priority: **A**, worth adding before publishing; **B**, nice to have; **C**, optional or deliberately skipped.

| # | Official feature | What we have | Priority | Cost |
| --- | --- | --- | --- | --- |
| 1 | ~~**Read-only style**: Control / Content only~~ | DONE: `readOnlyStyle`: Control / Content only | done (was A) | done |
| 2 | ~~**On enter / On leave** events~~ | DONE: `onEnterAction` / `onLeaveAction` | done (was A) | done |
| 3 | ~~**Accessibility**: configurable aria label, clear button label, Aria required, live region announcing the option count and selected value, instructions~~ | DONE: Aria required, aria label, clear button label, live region, configurable texts, `loadingText` | done (was A) | done |
| 4 | ~~**Database source + Store value**: a list of objects, value stored in a String/Integer/Long/Enum attribute (Target + Value)~~ | DONE: `source` = Database with Target + Value attributes, or Selection only (Single); custom editability, On selection | done (was A) | done |
| 5 | ~~**Static values**: a hand-defined list of value + caption for String/Enum/Integer/Long/Boolean/DateTime/Decimal~~ | DONE (phase 3): `source` = Static with `staticAttribute` + `staticValues` (value, caption, custom content). Better than official: fuzzy ranking, stable ids from the value, external clear updates the widget | done (was B) | done |
| 6 | ~~**Boolean source**~~ | DONE (phase 3): `source` = Boolean, captions from the attribute formatter, no clear button | done (was C) | done |
| 7 | ~~**Large data: lazy loading** (loads when opened, 100 per page, filtered on the server)~~ + loading type spinner/skeleton | DONE: Loading mode auto/client/server, server search over several attributes, paging, debounce, "best N" hint; the loading type spinner / skeleton is done too (phase 4, at most 5 skeleton rows instead of 100) | done (was A) | done |
| 8 | ~~**Multi-select (reference set)**: checkboxes or row click, labels with ×, "select all", sorting of selected items~~ | DONE (phase 2): reference set and database Multi; `selectionMethod`, `selectedItemsStyle`, `selectAllButton(+Caption)`, `selectedItemsSorting`, `removeValueAriaLabel`, `a11yNoOptionsSelected`. Better than official: labels with real focusable `<button>` remove controls, Backspace removes the last item, select all covers all matches (not only the rendered page) and keeps the other selected items | done (was B) | done |
| 9 | ~~**Custom content**: widgets inside options (Yes / List items only)~~ | DONE (phase 3): `customContentType` yes / listItem / no for association, database and static; search still uses the caption, no highlighting inside the content | done (was B) | done |
| 10 | ~~**Footer content**: e.g. an "Add new" button under the list~~ | DONE: `showFooter` + `menuFooterContent` | done (was B) | done |
| 11 | ~~**On filter input change** with the filter text passed into the action + debounce~~ | DONE (phase 4): `onFilterInputAction` with the `filterInput` variable, debounced by `filterDebounce` | done (was B) | done |
| 12 | ~~**Selection type Single/Multi** for "listen to widget" (database source)~~ | DONE (phase 2): `itemSelection` Single or Multi | done (was C) | done |
| 13 | ~~**Filter type** Contains (exact) / Starts-with / None~~ | DONE (phase 4): `filterType` fuzzy (ours) / contains / startsWith / none. Starts with is a prefix of the whole text (the official client mode matches any word) | done (was C) | done |
| 14 | ~~**Custom editability** (Default/Never/Conditionally) for the database source without a target~~ | DONE (phase 1): `customEditability` + `customEditabilityExpression` | done (was C) | done |
| 15 | ~~**Atlas design properties** (Hide background, Color)~~ | DONE (phase 4): README has the `design-properties.json` snippet for our widget id, the classes are in our SCSS (a widget cannot ship design properties in its mpk; tested in a running 11.12.6 app) | done (was C) | done |

## Recommended order

1. Quick wins: items 1, 2, 3, 10 (done).
2. Then item 4 (database source + Store value), because that is the most common use besides associations.
3. Item 7 (large data) before publishing on the Marketplace, otherwise tables above 1000 rows lose data in the search.
4. Items 8, 9, 5, 11 as later versions. All rows are now done; what is left is verification in a running Studio Pro app (see the README, Limitations).
