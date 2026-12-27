# Related List: design

Answers Mendix Idea Portal idea 3892 (27 votes): show a one-to-many (or many-to-many) relation inside a **Data Grid 2 custom content column** as a comma separated list or as labels, **without one database request per row**.

Target: Mendix 11 (React client only), Studio Pro 11.12.6, `mendix` typings 11.17 and `@mendix/pluggable-widgets-tools` 11.16.1 as installed. Every API below was checked in `node_modules/mendix/index.d.ts`, `mendix/filters/builders.d.ts`, `custom_widget.xsd` and the docs pages "Pluggable Widgets Property Types" and "Client APIs: List Values". What the docs and typings do **not** say is listed under "Unverified" at the end.

## The problem

A widget in a DG2 custom content column exists once per row. If every instance had its own list data source, every row would fire its own request (N requests per grid page). Mendix has no way to share one data source between widget instances.

## The design: one loader per page, dumb cells

```
 page
  +-- Related List Loader   (once, e.g. above the grid; renders nothing)
  |      childSource  = Delivery list (XPath mirrors the grid)
  |      link         = association Delivery_City      (or: key attribute)
  |      caption      = Delivery.Description
  |
  +-- Data Grid 2 over City
         column "Deliveries"  (custom content)
            +-- Related List   loaderName + Row object (or Row key)
```

1. Each cell registers its row key in a shared store when it mounts and removes it when it unmounts.
2. The loader reads the keys of all mounted cells (a microtask coalesces a burst of mounts, then a debounce of 50 ms by default), builds **one** filter `or(equals(association, literal(row1)), ..., equals(association, literal(rowN)))` and applies it to its single list data source. One data request returns the children of every row on the page.
3. The loader groups the children by row key and publishes the groups. A cell subscribes to its own key (`useSyncExternalStore`), so it re-renders only when its own group changes.
4. Paging, sorting or filtering the grid changes the mounted set. The loader sees a key it has not loaded yet and applies one new filter: one request per page.

The cell widget has **no list data source at all** (tested in the XML spec), so a cell cannot cause a request.

### Why two widgets in one mpk

A widget cannot be configured once and shared, and a data source property makes a request per widget instance. The loader owns the only list data source; the cell only reads. The tools build one widget per package, so `rollup.config.mjs` adds the second widget's bundles (amd, es, editor config, editor preview) to the same output folder and the same `.mpk`. `npm run build` produces `dist/1.0.0/mxdevease.RelatedList.mpk` with both widgets (`mxdevease.relatedlist.RelatedList` and `mxdevease.relatedlist.RelatedListLoader`).

### The store lives on `globalThis`

Mendix loads every widget as its own bundle, so `store/relatedStore.ts` is compiled into both widget files. A module level `Map` would exist twice and the loader would never see the cells. The registry is therefore stored on `globalThis` under `Symbol.for("mxdevease.relatedlist.registry")` with a version number. A test loads the module twice with `jest.isolateModules` and checks that both copies see the same registrations.

## Linking a child to its row

Two modes (property "Link over" on the loader). Both end in a string key per row.

### Association (preferred)

- Loader: property `parentAssociation` (`type="association"` with `dataSource="childSource"`) gives the client a `ListReferenceValue` / `ListReferenceSetValue`: `id`, `type`, `filterable` and `get(item)` which returns the referenced object (or objects) of a child. The group key is the **object id** (`ObjectItem.id`, a GUID string).
- Cell: property `rowObject` (`type="datasource" isList="false"`, source type Context) gives a `DynamicValue<ObjectItem>`: the row object. Object data sources exist from Mendix 11.11, so they work in 11.12.6. The key is `rowObject.value.id`.
- Filter: `equals(association(id), literal(rowObject))` for a reference, `contains(association(id), literal(rowObject))` for a reference set. `literal` accepts an `ObjectItem` (`LiteralBuilderValue = PrimitiveLiteralValue | ObjectItem | ObjectItem[]`), and the builders docs say `contains` on a reference set takes a Reference literal. `equals` on a reference set only supports `empty()`, so `contains` is the right operator there. The docs also say: "An attempt to filter on a non-filterable association leads to an error", hence the `filterable` check (see fallback).
- Why this is better than the string key proposed first: the key is unique (no two rows share a GUID), needs no expression, and the filter uses the documented association filtering.
- Price: the `association` property type requires `selectableObjects` (a list data source property) according to the property types docs. Studio Pro 11.12.6 rejects an association without it ("Selectable objects data source must be configured"), so the developer selects the grid entity. Tested live in Mendix 11.12.6: a filter `equals(association, literal(item))` only accepts an ObjectItem that came from that same selectable source (the client compares the item's source with the association's `selectableObjectsId`; a made-up `{id}` or the grid row object is rejected). The loader therefore reads Row options once, up to Maximum rows (1000), and takes the literals from them. Requests: one for Row options when the page opens, then one child request per grid page. Rows outside Row options get no related objects and a warning; Link over: Attribute avoids Row options entirely. The editor config reports an error when Row options is missing.

### Attribute (fallback)

- Loader: property `parentKey` (`type="attribute" dataSource="childSource"`, String, Integer, Long or AutoNumber) gives a `ListAttributeValue`. It can be an attribute over an association, for example `Delivery_City/City/Code`. The key is the attribute value as a string.
- Cell: property `rowKey` (expression, String), for example `$currentObject/Code` or `toString($currentObject/CityNumber)`. The value must be **unique per row**: with `$currentObject/Name` two cities named alike share their deliveries.
- Filter: `equals(attribute(id), literal(key))`. For numeric attributes the literal is a `Big`.
- If the attribute is a list (an attribute over a reference set path gives a `ListAttributeListValue` with `isList: true`, `get` returns an `EditableListValue`), the loader reads all its values, so one child can belong to several rows.
- Why it is only the fallback: the docs do not say whether the Studio Pro attribute picker for a data source linked attribute accepts association paths, nor whether such an attribute is `filterable` at runtime. Both are checked at runtime (`filterable`) but not verified in Studio Pro (see "Unverified").

### When the link cannot be filtered

If `filterable` is `false` the loader does not call `setFilter`. It loads the data source as it is (limit "Maximum objects"), groups in the browser and marks every key as known, so rows that appear later need no further request. A warning is logged once. The XPath must then be narrow.

## Request timing (what the loader does to avoid extra requests)

1. On mount: `setLimit(0)`. The docs: "When a limit is set to 0, ListValue will avoid sending a request to the server." The list does not load anything while no cell has registered.
2. When keys arrive: `setFilter(filter)` first, **then** `setLimit(maxChildren)` (the first time only). With the limit still 0 the filter sends nothing; the limit call sends the one request that carries both. Afterwards each new page is a single `setFilter` call.
3. `setFilter` / `setLimit` / `setSortOrder` are only called from effects and timers, never during render.
4. The loader remembers what it asked for (`pending`). The result is accepted when the data source reports `loading` and later `available`, or when `ds.filter` equals the applied filter (structural comparison) and the limit is above 0. This prevents publishing the empty list of the limit 0 state. The filter is only applied again for keys that were not loaded; rows that only disappear send nothing. A grid without rows sends nothing. No refetch loop: `applyKeys` returns while a request is pending, and re-checks once afterwards.
5. If the data source has more objects than "Maximum objects" (`hasMoreItems`) a warning is logged once and `stats.truncated` is set. The children beyond the limit are missing.
6. Cells that mount before the loader (loader below the grid) are buffered by the store. The "no loader" message and the console warning come only after "Loader wait" (1500 ms by default).

What the first load costs: Mendix may start a first unfiltered load before the widget's first effect runs. To keep that small, write the XPath of the loader's data source so it mirrors the grid (see README).

## Item click

An `action` property with `dataSource` gives a `ListActionValue` whose `get(item)` returns an action for one child. `onItemClick` on the loader uses it: the cell shows items as buttons when the loader has an action, and a click runs `get(item).execute()` for the loaded child. No request happens until the click, and none is added by it. It is therefore **in** the package. The child must still be on the loaded page (it is, because it was just displayed).

## Many-to-many

The same loader works from the side of the reference set:

- The loader's data source is the **child** entity (the stops, `City`) and the association is the reference set seen from it (`Delivery_Stops`, which has owner Both, so it can be navigated from both sides). The row is a `Delivery`.
- The filter is `or(contains(association(Delivery_Stops), literal(delivery1)), ...)`.
- Each child (`City`) reads its set of deliveries from `get(city).value` (`ObjectItem[]`) and is placed in the group of every delivery it belongs to. Tested ("many-to-many group").
- Risk: reading a reference set for every child may need a retrieve per child in the Mendix client. Whether the client delivers the ids of a reference set together with the list is not documented. The loader waits while a value reports `loading`, but cannot make that retrieval cheaper. For large lists use the modelling below.
- Guaranteed one request: model the relation as an association entity `DeliveryStop` with two references (to `Delivery` and to `City`) and a `CityName` attribute (denormalized or an attribute over the association path). That is a plain one-to-many: loader data source `DeliveryStop`, association `DeliveryStop_Delivery`, caption `CityName`.

## Caption

`captionType` attribute (`ListAttributeValue.get(item).displayValue`, so numbers and dates are formatted) or expression (`ListExpressionValue.get(item).value`). A value that reports `loading` makes the loader wait for the next props instead of publishing an empty caption.

## Other decisions

- Text display renders one string (`captions.join(separator)` plus the "more" text). Labels render a `<ul aria-label>` with `<li class="label label-<style>">`; "+N more" is a last `<li>`.
- Cells show a skeleton (`aria-busy`) while their key or their group is loading. After the wait time without loader they show one line of configuration help.
- `moreText` is a plain string with `{count}`: a text template cannot hold a client side placeholder. It is therefore not translatable via Studio Pro translations.
- `maxChildren` (default 2000) is the single request's limit. No paging of the child list: one request per grid page is the goal.
- The loader keeps the data of the current set of rows only (a new publish replaces the old). Going back to a page reloads it (one request).
- After an answer the loader groups the current items again after every render. Mendix refreshes the data source itself when a child is committed or deleted with refresh in client; the store ignores a publish without changes, so this causes no extra render and no request. While the data source reloads, the cells keep the old text.
- A row that is missing from Row options is remembered and loaded as soon as Row options contains it.

## Tests

`npm test` (jest, React Testing Library): store (batching of 50 cells to one notification, reference counting, snapshot identity, `globalThis` sharing between bundle copies), filter building (0, 1 and many keys, reference, reference set, attribute, numeric), grouping (many-to-many, loading values), view (text, labels, maximum, "+N more", empty text, skeleton, buttons, a11y), the loader with cells (50 cells make 1 `setFilter` and 1 request in the order limit 0, filter, limit; page change makes exactly one more; no refetch loop; no request for disappearing rows; loader after cells; missing loader; unfilterable link; truncation; item click; sort; caption expression; attribute and reference set links), editor config, and the XML spec (one-line texts, `assignableTo` rule, layout matches `PROPERTIES-LAYOUT.md`, the cell has no list data source).

## Unverified (needs Studio Pro 11.12.6 and a running app)

1. Whether Studio Pro lets you choose the `parentAssociation` while `parentOptions` is empty, and whether the runtime then passes the association to the widget. If not, use "Link over: Attribute".
2. Whether a data source linked `attribute` property accepts an attribute over an association path (picker) and whether it is `filterable` (runtime).
3. Whether `setFilter` then `setLimit` in the same tick is one request (the design assumes limit 0 swallows the first), and whether the first load is avoided at all. Check the browser network tab: one `/xas/` retrieve per grid page.
4. Whether `ListAssociationValue.get(item)` for a reference needs no extra request, and the cost for reference sets.
5. Whether the object data source (Context) of the cell yields the row object inside DG2 custom content (it should, widgets there get the row as context).
6. Whether the loader widget gets its props when it renders `null` (it should; the Show status option renders a line).
7. The behaviour of the shared store when the page is rendered more than once (modals, popups): two loaders with the same name log a warning. Each loader keeps its own data in the store (a publish replaces only the data of that loader), so a page and a pop-up with the same name do not overwrite each other. Not checked in a running app.
