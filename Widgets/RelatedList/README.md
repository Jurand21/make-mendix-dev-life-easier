# Related List

Pluggable web widgets for **Mendix 11 (React client)**: show a one-to-many or many-to-many relation inside a **Data Grid 2 custom content column** as text (`Pallets #0, Cables #1, +2 more`) or as labels, with **one data request per grid page** instead of one per row.

Answers Marketplace idea 3892. How it works and why: [docs/DESIGN.md](docs/DESIGN.md). Dialog layout: [docs/PROPERTIES-LAYOUT.md](docs/PROPERTIES-LAYOUT.md).

The package has two widgets:

| Widget | Id | Where |
| --- | --- | --- |
| Related List Loader | `mxdevease.relatedlist.RelatedListLoader` | once on the page, for example above the grid. Shows nothing. |
| Related List | `mxdevease.relatedlist.RelatedList` | in a Data Grid 2 custom content column. One per row, but without a data source. |

## Why not a data source in the column

A widget in a custom content column exists once per row. A data source property on it would fire one request per row, 50 rows on a page means 50 requests. Here only the loader has a data source. The cells tell it which rows are on the page, and it loads the children of all of them with one filter.

## Set up

Example: a Data Grid 2 over `City`, with a column that shows the `Description` of its `Delivery` objects (`Delivery_City` is a reference from `Delivery` to `City`).

1. Put the **Related List Loader** on the page, above or below the grid (the order does not matter).
2. **Related objects**: a database data source over the child entity, `Delivery`. Write the XPath so it mirrors the grid, for example `[MyModule.Delivery_City/MyModule.City[Active = true()]]` when the grid shows active cities. This matters: it limits what can ever be loaded, and Mendix may start the data source once before the widget can narrow it.
3. **Loader name**: for example `cityDeliveries` (the default is `default`; use a different name per loader on a page).
4. **Link over: Association**. **Association**: `Delivery_City`. Set **Row options** to the grid's entity and XPath. Mendix filters an association only with objects from this source, so the loader reads it once (**Maximum rows**, default 1000) and keeps it while the grid pages. For larger tables use **Link over: Attribute**, which needs no Row options.
5. **Caption from: Attribute**, **Caption attribute**: `Description` (or an expression).
6. In the grid, add a column with **Show: Custom content** and drop a **Related List** in it.
7. In the Related List: **Loader name** `cityDeliveries`. **Row object**: Source **Context** (the current `City`).
8. Choose **Display as** text or labels, **Maximum items** and so on in the Display tab.

If the Association cannot be chosen, or you prefer a business key: **Link over: Attribute**, **Key attribute** `Delivery_City/City/Code` (a unique String, Integer, Long or AutoNumber), and in the Related List clear Row object and set **Row key** to `$currentObject/Code` (numbers: `toString($currentObject/CityNumber)`). The key must be unique per row. Names are usually not unique: `$currentObject/Name` would merge the deliveries of two cities with the same name.

### Many-to-many: stops of a delivery

Data Grid 2 over `Delivery`, labels with the `Name` of its `City` stops (`Delivery_Stops`, reference set from `Delivery` to `City`, owner Both):

1. Loader **Related objects**: data source over **`City`**, XPath for example `[MyModule.Delivery_Stops/MyModule.Delivery]`.
2. **Link over: Association**, **Association**: `Delivery_Stops` (as seen from `City`, a reference set).
3. **Caption attribute**: `City.Name`.
4. The grid column over `Delivery`: Related List, Row object = Context (the `Delivery`), **Display as: Labels**.

For long lists a one-to-many model is cheaper and certain to be one request: an entity `DeliveryStop` with references to `Delivery` and `City` (and `CityName`). Loader data source `DeliveryStop`, association `DeliveryStop_Delivery`, caption `CityName`. See DESIGN.md, "Many-to-many".

## Performance

- Exactly one request per grid page: the loader sets the limit to 0 first (the docs say no request is sent), sets the filter, then raises the limit.
- The filter is a single `or(...)` over the keys of the rows on the page (one key: a plain `equals`).
- Cells only re-render when their own group changes.
- Rows that disappear (delete, filter) send no request. Going to another page sends one.
- Turn on **Show status** in the loader to see rows, objects and requests while you develop.
- Watch the browser network tab once in your app: one retrieve per grid page is the goal.

Try it without Mendix: `npm run demo`, then `npm run demo:serve` (http://localhost:5180). A fake grid of 50 cities with a fake data source counts the requests on screen.

## Properties

See [docs/PROPERTIES-LAYOUT.md](docs/PROPERTIES-LAYOUT.md) for the full list. In short:

**Loader**: Related objects, Loader name, Link over, Association, Row options (grid entity, read once), Maximum rows (1000), Key attribute, Caption from / attribute / expression, On item click, Maximum objects (2000), Debounce (50 ms), Sort attribute and direction, Show status.

**Related List**: Loader name, Row object, Row key, Display as (text, labels), Separator, Label style, Maximum items (0 = all), More text (`+{count} more`), Empty text, Aria label, Loader wait (1500 ms).

## Limitations

- One loader serves one child list. Use another loader (and loader name) for another relation, for example a second column.
- A page and a pop-up opened from it can use the same loader name: each loader keeps its own data. Different names are still better, because a loader then asks only for its own rows.
- Related objects with an empty caption are not shown. A row whose Row key is empty, or is not a number while the Key attribute is numeric, shows the Empty text.
- All rows of a page must fit in **Maximum objects** children. If more match, some children are missing and a warning is logged.
- Group order is the order of the data source (use the Sort attribute).
- **More text** is a plain string, not translatable through Studio Pro.
- The filter grows with the page size (50 rows: 50 terms). Use a reasonable page size.
- A reference set read per child may be slower than a reference (see DESIGN.md).
- The loader can only be applied to a data source, so editing child objects is out of scope: this widget displays.
- The cells follow the loader's data source: when Mendix refreshes it after a child is created, changed or deleted, the text changes too, without a request from the widget itself.
- Several checks need Studio Pro 11.12.6 and a real app: DESIGN.md lists them under "Unverified".

## Build

```
npm install
npm test            # jest
npm run lint
npx tsc --noEmit
npm run release     # dist/1.0.0/mxdevease.RelatedList.mpk with both widgets
npm run demo        # demo/dist
```

`rollup.config.mjs` adds the second widget to the build of `@mendix/pluggable-widgets-tools` (which builds one widget per package).

Author: Jurand21. Licence: MIT, see [LICENSE](LICENSE).
