# Vehicle Profit & Loss — plan (Phase 0 of the Transport Management System)

**Plan date:** 2026-12-27
**Status:** Plan only — no code written. The owner will start on it soon.
**Parent plan:** [transport-management-system.md](transport-management-system.md) (full TMS for a transport *company*: fleet, drivers, trips, fuel, maintenance, own billing).

---

## 1. Why this exists

The full TMS plan is for a business whose *product* is transport. Most CashbookBD
clients are not that: they are traders, tiles/cement/rod dealers and producers who
**own a few trucks to carry their own goods**. Every one of their sales, purchase and
delivery screens already asks for a **Vehicle No**, so the app knows which truck
carried which invoice — but nothing adds that up.

Goal: per vehicle, for a date range, show what it carried, what it earned, what it cost
(fuel, driver, toll, repair, tyres) and the net — **using the data already being
entered**, with as few new screens as possible. Whatever this phase creates must be
the same tables the full TMS later uses, so nothing is thrown away.

## 2. What already exists (checked 2026-12-27)

| Where | What | Note |
|---|---|---|
| `inventory_sales_masters.vehicle_no` | free text on every sales invoice | model `App\Models\Inventory\InventorySalesMaster` |
| `inventory_purchase_masters.vehicle_no` | free text on purchase invoices | added by ALTER in `database/sql` |
| `inventory_delivery_masters.vehicle_no` | free text on delivery challans | model `InventoryDeliveryMaster` |
| Sales Order, Production Sales/Purchase, Construction/Electronics purchase, Labour invoice | also write `vehicle_no` | see controllers under `app/Http/Controllers/Inventory`, `Production`, `SalesOrder` |
| Ledger Details report | shows it as `truck_no` | `ReportsController` ~L4277 / L4302 |
| Carriage on purchase | posted to COA level-4 head **197** (not a column) | `ReportsController` ~L5263, bill charges |
| React | `formatTransportationNumber()` writes a plate consistently | `src/components/utils/utils-functions/formatRoleName.tsx` |
| Print designer | `vehicle_no` is a document field and a ledger line column | `printTemplate.ts` |

**Gaps**

1. `vehicle_no` is **free text** — "DHA-11-2345", "dha 11 2345", "Dhaka Metro-Ta 11-2345" are three trucks to SQL. There is no vehicle list.
2. **Costs are not linked to a vehicle.** Fuel, driver pay, tolls and repairs are paid through Payment / Journal vouchers against expense heads; nothing says which truck.
3. **Income is not defined.** For a dealer delivering its own goods, the truck earns nothing on paper unless a carriage charge is billed. What counts as the vehicle's income must be decided (§6, open item 2).
4. Hired trucks (someone else's vehicle, paid per trip) are mixed in with own trucks.

## 3. Design

### 3.1 Vehicle list (setup)

Reuse **`tms_vehicles`** from the parent plan (§2.4) — create only the columns this phase
needs, the rest come with the full TMS:

`id, company_id, branch_id, vehicle_no (normalized, unique per company), display_no,
ownership_type ('own' | 'hired'), driver_name, notes, status, timestamps, deleted_at`.

- `vehicle_no` stores the **normalized** plate (upper case, spaces/dashes collapsed — the
  same rule as `formatTransportationNumber`, written once in PHP and once in TS, with a
  test that both agree on a list of real plates).
- A screen **Transport → Vehicles**: list + add/edit, `RowActions` for the Action column
  (`rowActionsWidth(n)`, run `npm run actions:check`).

### 3.2 Linking existing invoices

- **No new column at first.** Invoices are matched to a vehicle by normalized `vehicle_no`.
  This makes every past invoice count from day one.
- A one-off **"Unmatched plates"** list: distinct `vehicle_no` values on invoices that
  match no vehicle, with a count — the owner either adds the vehicle or maps the spelling
  to an existing one (an alias row, `tms_vehicle_aliases(vehicle_id, raw_no)`).
- The invoice screens' Vehicle No box becomes a **dropdown of own vehicles that still
  accepts free text** (a hired truck is typed). Behaviour on save is unchanged: the text
  is stored in `vehicle_no`.
- *Later, if matching proves slow:* add nullable `vehicle_id` to the three masters,
  filled on save and back-filled once. Decide after measuring (§6, open item 5).

### 3.3 Costs

Add a **Vehicle** picker to the expense side of Payment and Journal vouchers.

- Store as nullable `vehicle_id` on **`acc_transaction_details`** (the line, not the
  master: one voucher can pay fuel for two trucks). Index `(company_id, vehicle_id)`.
- Shown only when the line's head is in a branch-configured set of "vehicle expense
  heads" (fuel, driver salary, toll/ghat, repair, tyre, insurance/fitness) — a `metas`
  row per branch, like the other branch settings.
- Carriage paid on a purchase (head 197) with a `vehicle_no` on the same purchase is a
  cost of that vehicle automatically — no extra entry. (Verify which head the **sales**
  side's carriage posts to before relying on it.)

### 3.4 Income

Configurable per branch (open item 2), default **(a)**:

- **(a)** the carriage/transport charge billed on sales invoices carrying that vehicle;
- **(b)** a notional freight rate per trip or per unit carried (owner sets a rate per vehicle),
  for dealers who never bill carriage but want to know if owning the truck pays;
- **(c)** none — cost-only report ("what does each truck cost me per trip / per bag").

### 3.5 Reports

1. **Vehicle P&L** — one row per vehicle: trips (distinct invoices/challans), quantity
   carried, income, cost by head, net, cost per trip, cost per unit carried. Drill into a
   vehicle.
2. **Vehicle statement** — one vehicle, date-ordered: each trip (invoice/challan, party,
   qty, income) and each cost line (voucher, head, amount), running net.
3. **Fuel per trip / per km** — only if odometer readings are captured (open item 4).

Each report: shared `Table`, Excel, print (bespoke print first; print-designer paper
later), help topic, `t()` keys in `src/locales/en/`, `npm run help:check` and
`npm run i18n:check`.

## 4. Project rules this work must follow

- Schema by raw SQL in `database/sql/` **and** the guarded section in the cumulative
  patch command (`php artisan patch:add-unit-type`) — never a Laravel migration.
- Permissions through `CompanyRoleScope::visiblePermissionNames()`; new permissions
  (`vehicles.view/create/edit`, `vehicle-reports.view`) granted to Owner by the patch.
- Sidebar: `SIDEBAR_MENUS` + `MENU_PERMISSIONS`; a branch module switch in
  Branch Settings → Modules ("Vehicles"), off by default.
- `company_id` from the user, never hardcoded; every client is company 1 in its own DB.
- Report row mappers are whitelists — name every new column in the API mapper and the screen.
- Mobile: note the new screens in `MOBILE_UI_SYNC_TRACKER.md`.

## 5. Phases

| Phase | Scope | Done when |
|---|---|---|
| 0.1 | `tms_vehicles` + aliases, Vehicles screen, plate normalizer (PHP + TS, tested), Unmatched plates list | owner can list trucks and map every past spelling |
| 0.2 | Vehicle P&L + Vehicle statement, cost side from carriage head + income option (a) | report foots to the ledger for a test branch |
| 0.3 | Vehicle picker on Payment/Journal lines, branch "vehicle expense heads" setting | fuel/driver/repair show per truck |
| 0.4 | Invoice Vehicle No as dropdown-with-free-text; income options (b)/(c) | new invoices pick from the list |
| → TMS | trips, drivers, fuel issues, maintenance from the parent plan, on the same `tms_vehicles` | — |

## 6. Open items — ask the owner before Phase 0.1

1. Which business types first (Trading, Tiles, Cement/rod dealers, Production)?
2. What is a vehicle's income: billed carriage (a), notional rate (b), or cost-only (c)?
3. Hired trucks: show them in the report (cost per trip paid to the owner) or own trucks only?
4. Capture odometer / fuel litres per trip, or money only?
5. Is matching by plate text acceptable, or should invoices store `vehicle_id` from the start?
6. Driver salary paid monthly for several trucks: split by trips, or charge to one truck?
