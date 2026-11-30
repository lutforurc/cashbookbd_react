# i18n checkpoint — 2026-11-30 (b)

A marker for the Bangla/English work: what is done, what is still English, and
how to continue from exactly here.

Machine-readable twin: [`i18n-checkpoint.json`](./i18n-checkpoint.json).

## Where the words live

| What | Path |
| --- | --- |
| English keys (source) | `cashbookbd_react/src/locales/en/common.json` |
| Bangla values (source of truth) | `cashbookbd_react/src/locales/bn/common.json` |
| Mobile asset (generated) | `mobileapp/app/src/main/assets/i18n_bn.json` |

Edit only the web locale files, then sync:

```bash
# in cashbookbd_react
npm run i18n:mobile

# or in mobileapp
node scripts/sync-i18n.mjs
```

## Counts at this checkpoint

- Web dictionary: **3762** keys (`menuLabel` + `tabLabel` + `uiLabel` + `reportLabel`).
- Mobile asset: **3254** merged English → Bangla entries.
- Web `npm run i18n:check`: 3762/3762 (100%).
- Mobile: `:app:assembleDebug` builds and runs.

## What is covered

**Web**
- Rendered-DOM translator reads the four dictionaries for exact text nodes,
  attributes (placeholder/title/aria-label/alt) and `<option>` text.
- Word-order rules: `Select X`, `Enter X`, `Search X`, `Add X`, `All X`,
  `Total X`, `X No`, `X Number`, `X Qty`, `X (Tk.)`, plus dashboard count
  phrases (`N invoices · M billed`, `N lines sitting still`, …).
- Dashboard card workings/hints, invoice submenu `OTHER`, serial-number and
  carrying-outward terms, business/office type names.

**Mobile**
- Every screen's `Text` goes through `ui/components/LocalizedText.kt`
  (import switched app-wide) → `NavigationLabels` → `UiDictionary`.
- The drawer, section headings (`SectionHeading`), submenu rows (`MenuListRow`)
  and screen titles are translated the same way.
- Same word-order rules as the web, plus ellipsis variants (`Saving...` /
  `Saving…`).
- Digits and dates draw in Bangla when the screen language is Bangla
  (`core/LocalDigits.kt`, `AmountFormat`, `DateFormat`, relative times).
- English mode bypasses all of this and shows the original strings.

## Still English on purpose (not missing)

- Long explanatory help paragraphs and sample/example data (Karim Motors,
  VEH-001, Toyota Hiace, …) — content, not labels.
- Values supplied by the API (branch/product/customer names) when the row has
  no local name; the rule is “Bangla if present, else English”.
- Rich-text `AnnotatedString` content; only plain `Text` strings are mapped.
- Route paths, JSON keys, log/debug strings.

## Continue from here

1. Add the missing key to **both** `en/common.json` and `bn/common.json`
   (English value mirrors the key).
2. `npm run i18n:check` in the web repo.
3. `npm run i18n:mobile` (or `node scripts/sync-i18n.mjs` in mobileapp).
4. Rebuild both apps.
5. When you stop, update the counts above and
   `i18n-checkpoint.json`, then tag the two repos again.

## How this checkpoint was tagged

Git tag: `i18n-checkpoint-2026-11-30b` on both repositories (supersedes
`i18n-checkpoint-2026-11-30`).

- web: `Reseller-ui`
- mobile: `main`
