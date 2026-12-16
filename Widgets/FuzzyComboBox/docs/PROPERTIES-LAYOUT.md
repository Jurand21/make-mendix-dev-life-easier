# Properties dialog layout (Studio Pro)

In the widget XML, a top-level `propertyGroup` is a **tab** and a nested `propertyGroup` is a **group box**. The layout follows the official Combo Box 2.5.0, so a Mendix developer finds everything in the usual place. Our extra features get their own **Search** tab.

## What was wrong (16.12.2026)
- `Label`, `Editability` and `Visibility` sat in our own "Common" tab. The official widget keeps them in the General tab, in the Label, Conditional visibility and Editability groups. Studio Pro adds Name and Tab index to its own Common tab by itself.
- The Editability, Search, Events and Accessibility tabs mixed loose properties with groups. Search had 12 unrelated settings in a single list.
- Prettier wrapped 25 descriptions over several lines, so Studio Pro showed them with newlines and indentation. This is the "rozjechany" (misaligned) look.
- Performance settings (loading mode, page size) were mixed with search tolerance, and the texts were scattered.

## Target layout

**General** (tab)
- Data source: `source`, `reference`, `optionsSource`, `itemSelection`, `enumAttribute`, `booleanAttribute`, `staticAttribute`, `staticValues` (object list: value, caption, custom content)
- Caption: `captionType`, `optionCaptionAttribute`, `optionCaption`, `customContentType`, `customContent`
- Store value: `targetAttribute`, `valueAttribute`
- General: `placeholder`, `noResultsText`, `clearable`, `showFooter`, `menuFooterContent`
- Multiple selection: `selectionMethod`, `selectedItemsStyle`, `selectAllButton`, `selectAllButtonCaption`
- Label: system `Label`
- Conditional visibility: system `Visibility`
- Editability: system `Editability`, `customEditability`, `customEditabilityExpression`, `readOnlyStyle`

**Search** (tab, our extras)
- Matching: `filterType`, `fuzziness`, `optionSearchText`, `highlightMatches`, `maxResults`
- Server search: `searchAttributes`, `serverTokenLength`, `diacriticVariants`, `filterDebounce`

**Events** (tab)
- Events: `onChangeAction`, `onSelectionAction`, `onEnterAction`, `onLeaveAction`, `onFilterInputAction`

**Accessibility** (tab)
- Accessibility: `ariaRequired`
- Aria labels: `ariaLabel`, `clearButtonAriaLabel`, `removeValueAriaLabel`
- Status messages: `a11ySelectedValue`, `a11yOptionsAvailable`, `a11yNoOptions`, `a11yNoOptionsSelected`, `a11yInstructions`

**Advanced** (tab)
- Performance: `loadingMode`, `maxLoaded`, `pageSize`, `loadingType`
- Multiple selection: `selectedItemsSorting`
- Texts: `loadingText`, `moreResultsText`

## Text rules
- Captions are in sentence case and short (1–4 words), e.g. "Selectable objects", "Caption type", "Server search page size".
- A description is **one line** of 1–2 sentences, with no line breaks or indentation inside `<description>`. It says what the setting does and, if needed, when it applies ("Only for reference sets.").
- The same concept always gets the same name: "option", "caption", "selectable objects".
- Enumeration values are in title case, as in Studio Pro ("Content only", "Row click").
