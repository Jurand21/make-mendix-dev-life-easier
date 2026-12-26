# Properties dialog layout (Studio Pro)

In the widget XML, a top-level `propertyGroup` is a **tab** and a nested `propertyGroup` is a **group box**. Studio Pro adds Name and Tab index to its own Common tab by itself. The package has two widgets, so there are two layouts. Neither widget needs all five tabs: the loader has no Display or Accessibility tab (it shows nothing), and the cell has no Events tab (the item click action belongs to the loader, see DESIGN.md).

The test `src/__tests__/RelatedList.xml.spec.ts` reads the "Target layout" blocks below and compares them with the XML, so this file and the XML cannot drift apart.

## Related List Loader

Placed once on the page. File: `src/RelatedListLoader.xml`, id `mxdevease.relatedlist.RelatedListLoader`.

### Target layout

**General** (tab)
- Data source: `childSource`, `loaderName`
- Parent link: `linkType`, `parentAssociation`, `parentOptions`, `maxParents`, `parentKey`
- Caption: `captionType`, `captionAttribute`, `captionExpression`

**Events** (tab)
- Events: `onItemClick`

**Advanced** (tab)
- Loading: `maxChildren`, `debounce`
- Sorting: `sortAttribute`, `sortDirection`
- Diagnostics: `showStatus`

### One-line descriptions

| Key | Caption | What it does |
| --- | --- | --- |
| `childSource` | Related objects | The child objects shown in the cells. The XPath mirrors the grid. |
| `loaderName` | Loader name | The name the Related List widgets use to find this loader. |
| `linkType` | Link over | Association (row identified by its object) or attribute (row identified by a unique value). |
| `parentAssociation` | Association | The reference or reference set of a child that points to its row. |
| `parentOptions` | Row options | The rows the association can point to: same entity and XPath as the grid. Mendix filters an association only with objects from this source, so the loader reads it once. |
| `maxParents` | Maximum rows | How many Row options the loader reads (default 1000). Rows outside get no related objects and a warning. |
| `parentKey` | Key attribute | The attribute of a child that holds the unique value of its row. |
| `captionType` | Caption from | Attribute or expression. |
| `captionAttribute` | Caption attribute | The attribute shown for every child. |
| `captionExpression` | Caption expression | An expression that returns the text of every child. |
| `onItemClick` | On item click | Runs for the clicked child. No extra request. |
| `maxChildren` | Maximum objects | The limit of the one request (default 2000). |
| `debounce` | Debounce (ms) | How long the loader waits for more rows before it sends the request (default 50). |
| `sortAttribute` | Sort attribute | Orders the children inside every row. |
| `sortDirection` | Sort direction | Ascending or descending. |
| `showStatus` | Show status | A line with rows, objects and requests for development. |

## Related List

The cell widget in the Data Grid 2 custom content column. File: `src/RelatedList.xml`, id `mxdevease.relatedlist.RelatedList`.

### Target layout

**General** (tab)
- Loader: `loaderName`
- Row: `rowObject`, `rowKey`
- Conditional visibility: system `Visibility`

**Display** (tab)
- Appearance: `display`, `separator`, `labelStyle`
- Limits and texts: `maxItems`, `moreText`, `emptyText`

**Accessibility** (tab)
- Accessibility: `ariaLabel`

**Advanced** (tab)
- Diagnostics: `loaderWait`

### One-line descriptions

| Key | Caption | What it does |
| --- | --- | --- |
| `loaderName` | Loader name | Must be identical to the name of the loader. |
| `rowObject` | Row object | Context object of the row. Use it with a loader that links over an association. |
| `rowKey` | Row key | Expression with a unique value of the row. Use it with a loader that links over an attribute. |
| `display` | Display as | Text or labels. |
| `separator` | Separator | The text between two captions in the text display. |
| `labelStyle` | Label style | The label colour class. |
| `maxItems` | Maximum items | Captions shown before the "more" text (0 = all). |
| `moreText` | More text | The text for the hidden captions, `{count}` is the number. |
| `emptyText` | Empty text | Shown when the row has no related objects. |
| `ariaLabel` | Aria label | The accessible name of the label list. |
| `loaderWait` | Loader wait (ms) | How long the widget waits for its loader before it complains (default 1500). |

## Text rules

- Every description is one line and ends with a full stop (no line breaks: Studio Pro shows them). The Prettier override with `printWidth: 10000` for `*.xml` keeps it that way.
- Captions are short and in sentence case.
- An expression with `<returnType assignableTo=...>` may only be required if its target property is required (Studio Pro rule, tested). No property of this package uses `assignableTo`.
