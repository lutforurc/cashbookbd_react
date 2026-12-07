# LPG Business module — plan and build contract (2026-12-06)

Owner's decisions (asked one at a time, 2026-12-06):

1. The client is a **dealer**: buys straight from the LPG company, sells straight to consumers. One dealer may carry several brands.
2. **Other-brand empties**: a setting per brand × size says whether that brand's empty is accepted and the extra charge. The charge fills in on the sale and can be changed there. Not accepted = that brand cannot be picked.
3. A new customer taking a cylinder **buys** it (no security deposit). The bill shows a gas line and a cylinder line.
4. A customer may bring empties back **later**: "cylinders owed" per customer by size, an "empty received" entry, and a report of who holds how many. The same owed count runs with the company (empties sent vs fulls received).
5. **Count only**: no per-cylinder serial numbers.
6. Branch Settings → Modules switch named **"LPG Business"** (`lpg_business_module`, default OFF). Sidebar menu id `lpg`.
7. **Everything lives inside the one "LPG Business" main menu**: setup, forms, lists, reports and settings.

Cylinder sizes are in kg (12 kg is the common one). Prices change monthly (BERC), so prices are edited on the cylinder setup.

## 1. Data (SQL: `cashbook_api/database/sql/2026_12_06_lpg_business.sql`, already applied to local `krishibitandatabase`)

Reused, never changed in shape:
- `product_items`: each brand × size is **two products**: Full (`cylinder_type = 1`) and Empty (`cylinder_type = 0`), with `pack_size_id` = size and `manufacture_id` = brand. Stock and FIFO layers stay in the normal inventory tables, so the normal stock reports keep working. Do **not** rely on `category_id = 9` (it is "Sink" in some databases): find or create a product category named "LPG Cylinder" per company.
- `product_pack_size` (sizes: "12 Kg", …) and `product_manufacturers` (brands), both company-scoped.
- `cylinder_due_transaction`: the owed count. `head_id` = party's coa4 id, `product_id` = the **empty** item of the brand × size, `mtm_id` = the voucher. Customer: `stock_out` = fulls given without an empty back (customer owes us), `stock_in` = empties brought back later. Company/supplier: `stock_out` = empties sent, `stock_in` = fulls received against them. Owed = Σ out − Σ in, grouped by **size** (pack_size of the item).

New:
- `lpg_cylinders`: one row per branch × brand × size, linking `full_item_id`/`empty_item_id` and the prices (`gas_purchase_price`, `gas_sale_price`, `cylinder_cost` = value of one empty shell, `cylinder_sale_price`). `sells_gas = 0` marks an other-brand size kept only to hold its empties.
- `lpg_exchange_rules`: per branch × `lpg_cylinder_id` (an other-brand row): `accept`, `charge`. No row = not accepted. The brand being sold is always accepted at no charge when the empty is the same brand.
- `lpg_vouchers` (type 1 refill purchase, 2 sale, 3 empty received, 4 empty returned, 5 damaged, 6 brand swap, 7 owed opening) + `lpg_voucher_lines` (kind refill | package | cylinder_only | empty_in | empty_out | full_in | full_out | damaged). These are the module's own list/edit/report source; every voucher also has a `main_trx_master` row (`mtm_id`).

## 2. Stock and accounting rules

Value rule: **an Empty item is valued at `cylinder_cost`; a Full item at gas cost + cylinder cost.** Then:

| Voucher | Stock | Owed | Accounts |
|---|---|---|---|
| Refill purchase (company) | Empty(own brand) − sent (FIFO cost out); Full + received at gas price + that shell cost; new cylinders bought: Full + at gas + cylinder price | supplier: out = empties sent, in = fulls received for refill | Dr Purchase (gas + any new cylinders), Cr supplier / cash paid — the same way the existing purchase posts |
| Sale, line **refill** | Full − qty; Empty(brand of the returned empty) + returned qty at that brand's `cylinder_cost` | customer: out = qty − empties returned (if > 0) | Cr Sales (head 15) gas amount |
| Sale, line **package** | Full − qty | none | Cr Sales (15) gas + Cr **LPG Cylinder Sales** cylinder amount |
| Sale, line **cylinder_only** | Empty − qty | none | Cr LPG Cylinder Sales |
| Sale, exchange charge | — | — | Cr **LPG Exchange Charge** |
| Sale, money | — | — | Dr customer or cash (17), discount Dr 23 — exactly as the existing sales invoice posts (cash customer rules included) |
| Empty received (later) | Empty + qty at `cylinder_cost` | customer in | none |
| Empty returned | Empty − qty | supplier/customer out | none |
| Damaged | Full or Empty − qty | none | written off the way Product Out (damage/loss) writes off |
| Brand swap (with another dealer) | Empty brand A − n, Empty brand B + n; optional money | none | optional cash/party line |
| Owed opening | — | customer/supplier opening owed | none |

COGS of a refill sale then comes out as the gas cost (Full out at gas + shell, empty in at shell).

New heads, created by `sku_code` in the SQL patch the way `PF_PAYABLE` was: `LPG_CYLINDER_SALES` (under Sales, level 3 id 7) and `LPG_EXCHANGE_CHARGE` (other income). Gas sales stay on the normal Sales head 15 so trading reports, Sales Ledger, Cash Book and Daily Account Book keep working. Sale and refill purchase use the **existing sales and purchase voucher types/prefixes** (no new prefix), so every existing report picks them up. Empty received / returned / damaged / swap / owed opening may use an existing non-cash voucher type; a new prefix only if unavoidable (then also the print registry).

## 3. Permissions and switch

`lpg.view`, `lpg.setup`, `lpg.purchase`, `lpg.sale`, `lpg.adjust` (empty received/returned/damaged/swap/opening), `lpg.report`, granted in the patch to every role that has `sales.create` (as quotation did). Module key `lpg_business_module`, default OFF; API prefix `lpg` added to `BranchModuleEnabled`.

## 4. API (routes/api.php, prefix `lpg`, all JSON via foundData / notFound)

Setup (LpgSetupController):
- `GET lpg/cylinders` · `POST lpg/cylinders` (brand id or new name, size id or new name, prices, sells_gas → creates both products) · `POST lpg/cylinders/{id}` update · `POST lpg/cylinders/{id}/status`
- `GET lpg/brands`, `GET lpg/sizes` (dropdown lists)
- `GET lpg/exchange-rules` · `POST lpg/exchange-rules` (array save)
- `POST lpg/opening-stock` (full/empty/damaged opening per cylinder; posts as product opening) · `GET lpg/opening-stock`
- `POST lpg/owed-opening` (party, cylinder size, qty, direction)

Transactions (LpgTransactionController):
- `GET lpg/vouchers?type=&from=&to=&party=&q=&page=` · `GET lpg/vouchers/{id}` (lines + party + print data)
- `POST lpg/purchase` · `POST lpg/purchase/{id}` (update)
- `POST lpg/sale` · `POST lpg/sale/{id}`
- `POST lpg/empty-received` · `POST lpg/empty-returned` · `POST lpg/damaged` · `POST lpg/swap` (each with `/{id}` update)
- `POST lpg/vouchers/{id}/delete`
- `GET lpg/party-owed?party=` (owed by size for the sale form)
- `GET lpg/stock` (per cylinder: full, empty for the sale/purchase form)

Reports (LpgReportController):
- `GET lpg/reports/stock` (brand × size: full, empty, damaged, at customers, at company)
- `GET lpg/reports/other-brand-empties`
- `GET lpg/reports/customer-owed` · `GET lpg/reports/company-owed`
- `GET lpg/reports/daily-sales?from=&to=` (refill/package/cylinder-only counts, gas, cylinder, charge)
- `GET lpg/reports/cylinder-ledger?party=&cylinder=&from=&to=`
- `GET lpg/dashboard` (tiles)

## 5. Web screens (all under the "LPG Business" sidebar menu, own route prefix `/lpg/...`)

Setup: Cylinders (brand × size, prices), Exchange Settings, Opening Stock, Owed Opening.
Transactions: Refill Purchase (form + list), LPG Sale (form + list, print), Empty Received, Empty Returned, Damaged, Brand Swap, Voucher List (all types).
Reports: Cylinder Stock, Other-Brand Empties, Customer Owed, Company Owed, Daily LPG Sales, Cylinder Ledger. Dashboard.

Use the theme's shared controls (InputElement, DropdownCommon, ProductDropdown/party dropdowns, Button, IconButton, tabPill, FIELD_HEIGHT), `t('…')` for every word, Bangla in `src/locales/bn` with "নির্বাচন করুন", a help topic in `public/help/`, then `npm run i18n:check` and `npm run help:check`.

## 5a. Accessories (owner, 2026-12-06)

Gas burners, gas stoves, regulators, hoses and the like are sold (and bought) on the same LPG Sale / Refill Purchase. They are ordinary products (any product_items row that is not an LPG cylinder item), picked with the normal product search. Line kind `item`: `product_id`, `qty`, `rate`. Sale: stock out FIFO like any sales line, credit Sales head 15 (sale amount counts in `lpg_vouchers.total`; keep a separate `item_amount` figure in the response/print/daily report). Purchase: stock in at the rate, debit Purchase like any purchase line. No owed effect. `lpg_voucher_lines.lpg_cylinder_id` = 0 and the product id goes in a new nullable `product_id` column.

## 6. Mobile

Same screens after the API is in place.
