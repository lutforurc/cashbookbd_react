# Transport Management System (TMS) — Implementation Plan

**Project:** cashbookbd (Laravel API + React 19 SPA + MySQL/MariaDB)
**Module:** Transport Management System — fleet, drivers, trips, fuel, maintenance, billing, reports
**Plan date:** 2026-12-11
**Status:** Plan only — no code written yet. Reviewed 2026-12-11 against the project's conventions (SQL patches, permissions, voucher types, scheduler, sidebar).
**Phase 0:** [00-vehicle-profit-loss-plan.md](00-vehicle-profit-loss-plan.md) (2026-12-27) — per-vehicle P&L from the `vehicle_no` already on invoices, for clients who own trucks; builds on `tms_vehicles` below.

---

## 0. Deliverable location

This file (`docs/Transport Management System/transport-management-system.md`) is the plan.
Split the schema (§2) and the API contract (§6) out into `01-schema.md` / `02-api-contract.md`
only if the file becomes hard to work with.

---

## 1. Decisions taken (confirmed)

| Topic | Decision |
|---|---|
| Backend namespace | `App\Transport` with a self-contained folder tree, registered from `routes/api.php`. No nwidart dependency. If `nwidart/laravel-modules` turns out to be installed, the same tree moves under `Modules/Transport` unchanged. |
| Soft deletes | `SoftDeletes` (`deleted_at`) **plus** the app-wide `status TINYINT(1)` flag, so TMS screens behave like the rest of the system. Workflow state lives in a separate column name per table (never `status`). |
| Billing | Own `tms_invoices` / `tms_invoice_items` / `tms_payments`, writing real vouchers. No reuse of product-sales invoices. |
| Scope now | Complete plan for all 10 areas, implemented in phases; Phase 1 starts with schema + Fleet/Driver/Customer + Trip core. |
| Schema delivery | **No Laravel migrations.** Tables are created by raw SQL: `database/sql/transport_module.sql` **and** a guarded `runTransportSchema()` section in the cumulative patch command `app/Console/Commands/AddUnitTypeToBuildingUnits.php` (`php artisan patch:add-unit-type`) — the command is what reaches every client database. |
| Permission checks | `CompanyRoleScope::visiblePermissionNames()`, never `$user->can()` (it throws on this schema: `user_permissions` is missing). |
| Tenancy | Every client is its own database whose single company is id 1. Scope by `company_id` from the user; never hardcode `company_id = 1`. |

### Fitting the existing codebase

- **Vouchers:** every posting module writes `main_trx_master` → `acc_transaction_master` → `acc_transaction_details` via `apiMainTransactionMaster()` / `mainTrxNumber()` in `Helpers/helpers.php`. TMS does the same; `main_trx_master.is_approved` is the real approval flag.
- **Heads:** resolved by `acc_coa_level4s.sku_code` (never by id — ids differ per tenant).
- **Stock:** no stock table; `inventory_masters` / `inventory_details` is the only ledger (`stock_in`, `stock_out`, `purchase_price`, `godown_id`). A maintenance part issue writes there and every stock report picks it up.
- **Customers:** the party master (`cust_party_infos`) and its COA head remain the single source of receivables. `tms_customers` is a **profile extension** keyed by `party_id`, not a second customer master.
- **Permissions:** dotted names (`transport.trip.create`), registered in the SQL patch **and** `patch:add-unit-type`, in `config/route_permissions.php`, plus the React menu/route guards. The patch must also **grant** them (at least to the Super Administrator role) — a permission that belongs to no role refuses everybody, and platform admins hide the bug because the React gates let them through.
- **Voucher types:** a new kind of voucher gets its own `acc_vr_type` row (explicit id, same on every tenant, guarded INSERT); that id is both `main_trx_master.transaction_type` and the `vr_no` prefix. Every new prefix must also reach `VoucherPrintRegistry.tsx` (else "Unknown voucher type"), the Cash Book / Bank Book prefix lists in `ReportsController`, and report UNIONs.
- **Branch module switch:** `metas` key `transport_module` (default off), read through `flagMeta()`; API prefix `transport` added to the `[prefix, key]` list in `BranchModuleEnabled`; a toggle row in Branch Settings → Modules, `BRANCH_MODULES` line, and `branchModules.names/hints` in en/bn.
- **Frontend:** module folder under `src/components/modules/transport/`, eager imports in `App.tsx`, `RequirePermission` layout routes, sidebar registry in four places, `t('transport.*')` keys in `src/locales/{en,bn}/common.json`, help topic in `public/help/transport.json`.

---

## 2. Database schema

### 2.1 Conventions applied to every TMS table

| Convention | Value |
|---|---|
| Table prefix | `tms_` |
| Primary key | `id BIGINT UNSIGNED AUTO_INCREMENT` |
| Scope | `company_id INT NOT NULL`, `branch_id INT NULL` (NULL = company-wide, matching HRMS convention) |
| Audit | `created_by INT NULL`, `updated_by INT NULL`, `created_at`, `updated_at` |
| Lifecycle | `status TINYINT(1) NOT NULL DEFAULT 1`, `deleted_at TIMESTAMP NULL` |
| References to existing tables | `INT(11)` signed nullable (`main_trx_id`, `coa4_id`, `party_id`, `product_id`) to match existing keys |
| Money | `DECIMAL(18,2)` |
| Quantities | `DECIMAL(14,3)`; rates `DECIMAL(12,4)` |
| Engine/charset | InnoDB, `utf8mb4_unicode_ci` |
| FKs | No physical FK constraints on transactional tables (matches production convention); unique + composite indexes instead |
| Enum vs lookup | Fixed vocabularies as PHP backed enums + `ENUM`/`TINYINT` columns; user-editable vocabularies as lookup tables. Always compare an `ENUM` column with a **quoted string** — MariaDB compares ENUM against a number by index. |

### 2.2 Vehicle types — `tms_vehicle_types`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | PK |
| company_id | INT | no | — | scope |
| name | VARCHAR(60) | no | — | Truck, Cover Van, Pickup, Trailer, Bus, Container, Tanker… |
| code | VARCHAR(20) | yes | NULL | short code for reports |
| default_capacity_ton | DECIMAL(10,3) | yes | NULL | prefill only |
| axle_count | TINYINT UNSIGNED | yes | NULL | |
| sort_order | SMALLINT UNSIGNED | no | 0 | |
| status | TINYINT(1) | no | 1 | |
| timestamps / deleted_at | | | | |

**Indexes:** `UNIQUE uq_tms_vehicle_types_company_name (company_id, name)`, `idx_tms_vehicle_types_status (company_id, status)`.

### 2.3 Drivers — `tms_drivers`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | PK |
| company_id / branch_id | INT | no / yes | — | scope |
| employee_id | INT | yes | NULL | link to HRMS employee master (confirm table at implementation) |
| name | VARCHAR(120) | no | — | |
| phone | VARCHAR(20) | no | — | |
| alt_phone | VARCHAR(20) | yes | NULL | |
| nid_no | VARCHAR(30) | yes | NULL | |
| license_no | VARCHAR(40) | yes | NULL | |
| license_type | VARCHAR(30) | yes | NULL | Professional / Non-professional |
| license_expiry | DATE | yes | NULL | feeds expiry alerts |
| address | TEXT | yes | NULL | |
| joining_date | DATE | yes | NULL | |
| blood_group | VARCHAR(5) | yes | NULL | |
| emergency_contact_name | VARCHAR(120) | yes | NULL | |
| emergency_contact_phone | VARCHAR(20) | yes | NULL | |
| photo_path | VARCHAR(255) | yes | NULL | storage-relative |
| driver_status | ENUM('active','inactive','suspended') | no | 'active' | |
| rating | DECIMAL(3,2) | yes | NULL | 0–5, manual/derived later |
| status | TINYINT(1) | no | 1 | |
| timestamps / deleted_at | | | | |

**Indexes:** `idx_tms_drivers_phone (company_id, phone)`, `idx_tms_drivers_license (company_id, license_no)`, `idx_tms_drivers_status (company_id, driver_status)`.

### 2.4 Vehicles — `tms_vehicles`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | PK |
| company_id / branch_id | INT | no / yes | — | scope |
| vehicle_type_id | BIGINT UNSIGNED | no | — | → `tms_vehicle_types` |
| vehicle_no | VARCHAR(50) | no | — | registration number |
| chassis_no | VARCHAR(60) | yes | NULL | |
| engine_no | VARCHAR(60) | yes | NULL | |
| brand | VARCHAR(80) | yes | NULL | |
| model | VARCHAR(80) | yes | NULL | |
| manufacture_year | SMALLINT UNSIGNED | yes | NULL | |
| color | VARCHAR(40) | yes | NULL | |
| ownership_type | ENUM('own','lease','hired') | no | 'own' | |
| owner_name | VARCHAR(120) | yes | NULL | hired/lease owner |
| owner_phone | VARCHAR(20) | yes | NULL | |
| capacity_ton | DECIMAL(10,3) | yes | NULL | |
| capacity_cbm | DECIMAL(10,3) | yes | NULL | |
| fuel_type | ENUM('diesel','petrol','cng','octane','electric') | no | 'diesel' | |
| purchase_date | DATE | yes | NULL | |
| purchase_value | DECIMAL(18,2) | yes | NULL | |
| current_odometer | DECIMAL(14,2) | no | 0 | last known reading |
| default_driver_id | BIGINT UNSIGNED | yes | NULL | → `tms_drivers` |
| operational_status | ENUM('available','on_trip','under_maintenance','inactive','sold') | no | 'available' | |
| notes | TEXT | yes | NULL | |
| status | TINYINT(1) | no | 1 | |
| timestamps / deleted_at | | | | |

**Indexes:** `UNIQUE uq_tms_vehicles_no (company_id, vehicle_no)`, `idx_tms_vehicles_status (company_id, operational_status)`, `idx_tms_vehicles_type (vehicle_type_id)`, `idx_tms_vehicles_branch (company_id, branch_id)`.

### 2.5 Vehicle documents — `tms_vehicle_documents`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| vehicle_id | BIGINT UNSIGNED | no | — | → `tms_vehicles` |
| doc_type | ENUM('fitness','tax_token','insurance','route_permit','fitness_certificate','other') | no | — | |
| document_no | VARCHAR(60) | yes | NULL | |
| issuer | VARCHAR(120) | yes | NULL | |
| issue_date | DATE | yes | NULL | |
| expiry_date | DATE | yes | NULL | alert source |
| amount | DECIMAL(18,2) | yes | NULL | fee paid |
| file_path | VARCHAR(255) | yes | NULL | private storage |
| notes | TEXT | yes | NULL | |
| status / timestamps / deleted_at | | | | |

**Indexes:** `idx_tms_veh_docs_vehicle (vehicle_id, doc_type)`, `idx_tms_veh_docs_expiry (company_id, expiry_date)`.

### 2.6 Driver documents — `tms_driver_documents`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| driver_id | BIGINT UNSIGNED | no | — | |
| doc_type | ENUM('nid','license','police_verification','medical','photo','other') | no | — | |
| document_no | VARCHAR(60) | yes | NULL | |
| issue_date / expiry_date | DATE | yes | NULL | |
| file_path | VARCHAR(255) | yes | NULL | |
| notes | TEXT | yes | NULL | |
| status / timestamps / deleted_at | | | | |

**Indexes:** `idx_tms_driver_docs_driver (driver_id, doc_type)`, `idx_tms_driver_docs_expiry (company_id, expiry_date)`.

### 2.7 Transport customers — `tms_customers`

Profile over the existing party master; the receivable head stays on the party.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| party_id | INT | no | — | `cust_party_infos.id`; carries the COA/receivable head |
| customer_type | ENUM('corporate','individual') | no | 'corporate' | |
| company_name | VARCHAR(160) | yes | NULL | corporate |
| contact_person | VARCHAR(120) | yes | NULL | |
| phone | VARCHAR(20) | yes | NULL | |
| alt_phone | VARCHAR(20) | yes | NULL | |
| email | VARCHAR(120) | yes | NULL | |
| address | TEXT | yes | NULL | |
| nid_no | VARCHAR(30) | yes | NULL | individual |
| trade_license_no | VARCHAR(60) | yes | NULL | corporate |
| credit_limit | DECIMAL(18,2) | yes | NULL | NULL = unlimited |
| credit_days | SMALLINT UNSIGNED | no | 0 | ageing terms |
| notes | TEXT | yes | NULL | |
| status / timestamps / deleted_at | | | | |

**Indexes:** `UNIQUE uq_tms_customers_party (company_id, party_id)`, `idx_tms_customers_phone (company_id, phone)`.

### 2.8 Trips — `tms_trips`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| trip_no | VARCHAR(30) | no | — | `TRP-YYYYMM-0001` from `tms_sequences` |
| customer_id | BIGINT UNSIGNED | no | — | → `tms_customers` |
| vehicle_id | BIGINT UNSIGNED | no | — | |
| driver_id | BIGINT UNSIGNED | no | — | |
| route_name | VARCHAR(120) | yes | NULL | e.g. Dhaka–Chattogram |
| pickup_location | VARCHAR(160) | no | — | |
| pickup_lat / pickup_lng | DECIMAL(10,7) | yes | NULL | |
| delivery_location | VARCHAR(160) | no | — | |
| delivery_lat / delivery_lng | DECIMAL(10,7) | yes | NULL | |
| loading_at | DATETIME | no | — | |
| expected_delivery_at | DATETIME | yes | NULL | |
| actual_delivery_at | DATETIME | yes | NULL | |
| closed_at | DATETIME | yes | NULL | |
| cargo_description | VARCHAR(255) | yes | NULL | |
| cargo_weight_ton | DECIMAL(12,3) | yes | NULL | |
| cargo_qty | DECIMAL(12,3) | yes | NULL | |
| cargo_volume_cbm | DECIMAL(12,3) | yes | NULL | |
| packaging_type | VARCHAR(40) | yes | NULL | |
| freight_amount | DECIMAL(18,2) | no | 0 | agreed |
| advance_amount | DECIMAL(18,2) | no | 0 | |
| additional_charges | DECIMAL(18,2) | no | 0 | sum of surcharge lines |
| total_amount | DECIMAL(18,2) | no | 0 | freight + additional |
| due_amount | DECIMAL(18,2) | no | 0 | total − advance − receipts |
| start_odometer | DECIMAL(14,2) | yes | NULL | |
| end_odometer | DECIMAL(14,2) | yes | NULL | |
| total_km | DECIMAL(14,2) | yes | NULL | end − start |
| trip_status | ENUM('draft','booked','loaded','in_transit','reached','delivered','closed','cancelled') | no | 'draft' | |
| cancel_reason | VARCHAR(255) | yes | NULL | |
| return_trip_id | BIGINT UNSIGNED | yes | NULL | self-reference (return load) |
| invoice_id | BIGINT UNSIGNED | yes | NULL | → `tms_invoices` |
| main_trx_id | INT(11) | yes | NULL | voucher raised at invoice |
| notes / special_instructions | TEXT | yes | NULL | |
| created_by / updated_by | INT | yes | NULL | |
| timestamps / deleted_at | | | | |

**Indexes:** `UNIQUE uq_tms_trips_no (company_id, trip_no)`, `idx_tms_trips_status (company_id, trip_status, loading_at)`, `idx_tms_trips_vehicle (vehicle_id, loading_at)`, `idx_tms_trips_driver (driver_id, loading_at)`, `idx_tms_trips_customer (customer_id, loading_at)`.

### 2.9 Trip status log — `tms_trip_status_logs`

| Column | Type | Null | Notes |
|---|---|---|---|
| id | BIGINT UNSIGNED | no | PK |
| company_id | INT | no | |
| trip_id | BIGINT UNSIGNED | no | |
| from_status | VARCHAR(20) | yes | NULL on creation |
| to_status | VARCHAR(20) | no | |
| note | VARCHAR(255) | yes | |
| changed_by | INT | yes | user id |
| created_at | TIMESTAMP | no | append-only, no updated_at |

**Indexes:** `idx_tms_trip_logs_trip (trip_id, created_at)`.

### 2.10 Trip expenses — `tms_trip_expenses`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| trip_id | BIGINT UNSIGNED | yes | NULL | NULL = vehicle-level expense |
| vehicle_id | BIGINT UNSIGNED | yes | NULL | derived from trip when set |
| expense_date | DATE | no | — | |
| category | ENUM('fuel','toll','food','police','repair','driver_allowance','loading','unloading','other') | no | 'other' | |
| description | VARCHAR(255) | yes | NULL | |
| amount | DECIMAL(18,2) | no | 0 | |
| paid_by | ENUM('company','driver','customer') | no | 'company' | |
| payment_method | ENUM('cash','bank','mobile_banking','cheque','credit') | no | 'cash' | |
| paid_from_coa4_id | INT | yes | NULL | cash/bank head when paid by company |
| coa4_id | INT | yes | NULL | expense head override |
| main_trx_id | INT(11) | yes | NULL | voucher when posted |
| receipt_path | VARCHAR(255) | yes | NULL | |
| notes | TEXT | yes | NULL | |
| status / timestamps / deleted_at | | | | |

**Indexes:** `idx_tms_trip_exp_trip (trip_id, category)`, `idx_tms_trip_exp_vehicle (vehicle_id, expense_date)`.

### 2.11 Trip documents / POD — `tms_trip_documents`

| Column | Type | Null | Notes |
|---|---|---|---|
| id | BIGINT UNSIGNED | no | PK |
| company_id / branch_id | INT | no / yes | |
| trip_id | BIGINT UNSIGNED | no | |
| doc_type | ENUM('pod','signature','invoice_copy','other') | no | |
| file_path | VARCHAR(255) | yes | image or PDF |
| receiver_name | VARCHAR(120) | yes | |
| receiver_phone | VARCHAR(20) | yes | |
| received_at | DATETIME | yes | |
| signature_path | VARCHAR(255) | yes | |
| notes | VARCHAR(255) | yes | |
| status / timestamps / deleted_at | | | |

**Indexes:** `idx_tms_trip_docs_trip (trip_id, doc_type)`.

### 2.12 Fuel stations — `tms_fuel_stations`

| Column | Type | Null | Notes |
|---|---|---|---|
| id | BIGINT UNSIGNED | no | PK |
| company_id / branch_id | INT | no / yes | |
| name | VARCHAR(120) | no | |
| address | VARCHAR(255) | yes | |
| phone | VARCHAR(20) | yes | |
| status / timestamps / deleted_at | | | |

**Indexes:** `idx_tms_stations_name (company_id, name)`.

### 2.13 Fuel purchases — `tms_fuel_purchases`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| purchase_date | DATE | no | — | |
| station_id | BIGINT UNSIGNED | yes | NULL | |
| vehicle_id | BIGINT UNSIGNED | yes | NULL | NULL = bulk/tank purchase |
| fuel_type | ENUM('diesel','petrol','cng','octane','electric') | no | 'diesel' | |
| liters | DECIMAL(12,3) | no | 0 | |
| rate | DECIMAL(12,4) | no | 0 | |
| amount | DECIMAL(18,2) | no | 0 | liters × rate, server-computed |
| odometer | DECIMAL(14,2) | yes | NULL | reading at fill |
| payment_method | ENUM('cash','bank','mobile_banking','cheque','credit') | no | 'cash' | |
| paid_from_coa4_id | INT | yes | NULL | |
| invoice_no | VARCHAR(60) | yes | NULL | station slip |
| main_trx_id | INT(11) | yes | NULL | |
| notes | TEXT | yes | NULL | |
| status / timestamps / deleted_at | | | | |

**Indexes:** `idx_tms_fuel_pur_vehicle (vehicle_id, purchase_date)`, `idx_tms_fuel_pur_date (company_id, purchase_date)`.

### 2.14 Fuel issues — `tms_fuel_issues`

Quantity-and-mileage record; no double expense when the purchase is already expensed.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| vehicle_id | BIGINT UNSIGNED | no | — | |
| trip_id | BIGINT UNSIGNED | yes | NULL | |
| driver_id | BIGINT UNSIGNED | yes | NULL | |
| issue_date | DATE | no | — | |
| liters | DECIMAL(12,3) | no | 0 | |
| odometer | DECIMAL(14,2) | yes | NULL | |
| unit_cost | DECIMAL(12,4) | yes | NULL | from purchase average |
| cost_amount | DECIMAL(18,2) | yes | NULL | informational |
| source | ENUM('purchase','stock') | no | 'purchase' | |
| notes | VARCHAR(255) | yes | NULL | |
| status / timestamps / deleted_at | | | | |

**Indexes:** `idx_tms_fuel_iss_vehicle (vehicle_id, issue_date)`, `idx_tms_fuel_iss_trip (trip_id)`.

### 2.15 Maintenance orders — `tms_maintenance_orders`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| work_order_no | VARCHAR(30) | no | — | `WO-YYYYMM-0001` |
| vehicle_id | BIGINT UNSIGNED | no | — | |
| maintenance_type | ENUM('scheduled_service','breakdown','tyre','battery','body','engine','other') | no | 'scheduled_service' | |
| reported_at | DATETIME | yes | NULL | |
| service_date | DATE | no | — | |
| odometer | DECIMAL(14,2) | yes | NULL | |
| garage_name | VARCHAR(120) | yes | NULL | |
| garage_phone | VARCHAR(20) | yes | NULL | |
| mechanic_name | VARCHAR(120) | yes | NULL | |
| description | TEXT | yes | NULL | |
| labour_cost | DECIMAL(18,2) | no | 0 | |
| parts_cost | DECIMAL(18,2) | no | 0 | sum of part lines |
| discount | DECIMAL(18,2) | no | 0 | |
| total_cost | DECIMAL(18,2) | no | 0 | labour + parts − discount |
| payment_status | ENUM('unpaid','partial','paid') | no | 'unpaid' | |
| paid_amount | DECIMAL(18,2) | no | 0 | |
| next_service_km | DECIMAL(14,2) | yes | NULL | reminder |
| next_service_date | DATE | yes | NULL | reminder |
| order_status | ENUM('draft','approved','in_progress','completed','cancelled') | no | 'draft' | |
| main_trx_id | INT(11) | yes | NULL | |
| notes | TEXT | yes | NULL | |
| status / timestamps / deleted_at | | | | |

**Indexes:** `UNIQUE uq_tms_maint_no (company_id, work_order_no)`, `idx_tms_maint_vehicle (vehicle_id, service_date)`, `idx_tms_maint_status (company_id, order_status)`.

### 2.16 Maintenance parts — `tms_maintenance_parts`

| Column | Type | Null | Notes |
|---|---|---|---|
| id | BIGINT UNSIGNED | no | PK |
| company_id | INT | no | |
| maintenance_id | BIGINT UNSIGNED | no | → `tms_maintenance_orders` |
| product_id | INT | yes | existing inventory product |
| description | VARCHAR(160) | yes | free-text line |
| qty | DECIMAL(14,3) | no | |
| unit | VARCHAR(20) | yes | |
| rate | DECIMAL(18,2) | no | cost rate |
| amount | DECIMAL(18,2) | no | qty × rate |
| godown_id | INT | yes | default from settings |
| inventory_detail_id | BIGINT UNSIGNED | yes | row written in `inventory_details` |
| inventory_master_id | BIGINT UNSIGNED | yes | row written in `inventory_masters` |
| timestamps | | | |

**Indexes:** `idx_tms_maint_parts_maint (maintenance_id)`, `idx_tms_maint_parts_product (product_id)`.

### 2.17 Invoices — `tms_invoices`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| invoice_no | VARCHAR(30) | no | — | `TINV-YYYYMM-0001` |
| invoice_date | DATE | no | — | |
| customer_id | BIGINT UNSIGNED | no | — | |
| trip_id | BIGINT UNSIGNED | yes | NULL | one trip may be invoiced once |
| subtotal | DECIMAL(18,2) | no | 0 | |
| additional_total | DECIMAL(18,2) | no | 0 | |
| discount | DECIMAL(18,2) | no | 0 | |
| vat_percent | DECIMAL(5,2) | no | 0 | optional |
| vat_amount | DECIMAL(18,2) | no | 0 | |
| total | DECIMAL(18,2) | no | 0 | |
| received_amount | DECIMAL(18,2) | no | 0 | |
| due_amount | DECIMAL(18,2) | no | 0 | |
| invoice_status | ENUM('draft','issued','partly_paid','paid','cancelled') | no | 'draft' | |
| main_trx_id | INT(11) | yes | NULL | |
| notes | TEXT | yes | NULL | |
| created_by / updated_by | INT | yes | NULL | |
| timestamps / deleted_at | | | | |

**Indexes:** `UNIQUE uq_tms_inv_no (company_id, invoice_no)`, `UNIQUE uq_tms_inv_trip (trip_id)` (NULLs allowed repeatedly), `idx_tms_inv_customer (customer_id, invoice_date)`, `idx_tms_inv_status (company_id, invoice_status)`.

### 2.18 Invoice items — `tms_invoice_items`

| Column | Type | Null | Notes |
|---|---|---|---|
| id | BIGINT UNSIGNED | no | PK |
| company_id | INT | no | |
| invoice_id | BIGINT UNSIGNED | no | |
| item_type | ENUM('freight','detention','extra_loading','fuel_surcharge','other') | no | |
| description | VARCHAR(255) | yes | |
| qty | DECIMAL(12,3) | no | |
| rate | DECIMAL(18,2) | no | |
| amount | DECIMAL(18,2) | no | qty × rate |
| coa4_id | INT | yes | income head override |
| sort_order | SMALLINT | no | |
| timestamps | | | |

**Indexes:** `idx_tms_inv_items_invoice (invoice_id)`.

### 2.19 Payments — `tms_payments`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | BIGINT UNSIGNED | no | AI | |
| company_id / branch_id | INT | no / yes | — | |
| payment_no | VARCHAR(30) | no | — | `TRC-YYYYMM-0001` |
| payment_date | DATE | no | — | |
| customer_id | BIGINT UNSIGNED | no | — | |
| invoice_id | BIGINT UNSIGNED | yes | NULL | |
| trip_id | BIGINT UNSIGNED | yes | NULL | direct-against-trip receipt |
| amount | DECIMAL(18,2) | no | 0 | |
| method | ENUM('cash','bank','mobile_banking','cheque') | no | 'cash' | |
| account_coa4_id | INT | no | — | cash/bank head the money entered |
| reference_no | VARCHAR(60) | yes | NULL | |
| bank_name | VARCHAR(120) | yes | NULL | |
| cheque_no | VARCHAR(40) | yes | NULL | |
| cheque_date | DATE | yes | NULL | |
| payment_status | ENUM('received','cleared','dishonoured','cancelled') | no | 'received' | |
| main_trx_id | INT(11) | yes | NULL | |
| notes | TEXT | yes | NULL | |
| created_by / updated_by | INT | yes | NULL | |
| timestamps / deleted_at | | | | |

**Indexes:** `UNIQUE uq_tms_pay_no (company_id, payment_no)`, `idx_tms_pay_customer (customer_id, payment_date)`, `idx_tms_pay_invoice (invoice_id)`.

### 2.20 Number sequences — `tms_sequences`

| Column | Type | Null | Notes |
|---|---|---|---|
| id | BIGINT UNSIGNED | no | PK |
| company_id | INT | no | |
| branch_id | INT | yes | |
| doc_type | VARCHAR(20) | no | trip / invoice / payment / work_order |
| period | VARCHAR(6) | no | `YYYYMM` |
| last_number | INT UNSIGNED | no | incremented under `lockForUpdate` |
| timestamps | | | |

**Indexes:** `UNIQUE uq_tms_seq (company_id, branch_id, doc_type, period)`.

### 2.21 Relationship summary

```
tms_vehicle_types 1─n tms_vehicles
tms_drivers 1─n tms_vehicles (default_driver_id)
tms_vehicles 1─n tms_vehicle_documents
tms_drivers  1─n tms_driver_documents
cust_party_infos 1─1 tms_customers
tms_customers 1─n tms_trips 1─n tms_trip_expenses
tms_vehicles  1─n tms_trips 1─n tms_fuel_issues
tms_drivers   1─n tms_trips
tms_trips     1─n tms_trip_documents
tms_trips     1─0..1 tms_invoices 1─n tms_invoice_items
tms_invoices  1─n tms_payments
tms_vehicles  1─n tms_maintenance_orders 1─n tms_maintenance_parts
tms_maintenance_parts n─1 product (inventory) → inventory_details row
tms_trips     1─1 tms_trips (return_trip_id)
```

---

## 3. Schema patch (raw SQL, no migrations)

| File | Content |
|---|---|
| `database/sql/transport_module.sql` | `CREATE TABLE IF NOT EXISTS` for the 19 tables in §2, in this order: vehicle_types, drivers, vehicles, vehicle_documents, driver_documents, customers, sequences, trips, trip_status_logs, trip_expenses, trip_documents, fuel_stations, fuel_purchases, fuel_issues, maintenance_orders, maintenance_parts, invoices, invoice_items, payments. Then the `acc_vr_type` rows, COA heads (§4.4) and permissions + role grants. |
| `app/Console/Commands/AddUnitTypeToBuildingUnits.php` | `runTransportSchema()` doing the same, each step guarded by `Schema::hasTable` / `hasColumn` / an existence check, printing "added" or "already present — skipped". Safe to run twice. |

Both files list the same tables, voucher types, heads and permissions. Nothing is ever dropped.

---

## 4. Models, enums, services

### 4.1 Models — `app/Transport/Models/`

`VehicleType`, `Vehicle`, `VehicleDocument`, `Driver`, `DriverDocument`, `TransportCustomer`, `Trip`, `TripStatusLog`, `TripExpense`, `TripDocument`, `FuelStation`, `FuelPurchase`, `FuelIssue`, `MaintenanceOrder`, `MaintenancePart`, `TransportInvoice`, `TransportInvoiceItem`, `TransportPayment`, `NumberSequence`.

Common model traits/behaviours:
- `SoftDeletes`, `HasFactory`, `$guarded = []` or explicit `$fillable`.
- `casts`: dates → `date`, datetimes → `datetime`, money → `decimal:2`, qty → `decimal:3`, enums → PHP backed enums.
- Global scope `company_id = auth user's company` (existing base model/scope if one exists; otherwise an `HasCompanyScope` trait beside the models).
- Relationships exactly as §2.21; `Trip` exposes `expenses()`, `documents()`, `statusLogs()`, `invoice()`, `vehicle()`, `driver()`, `customer()`, `returnTrip()`.
- Computed accessors: `Trip::getProfitAttribute()` (freight + additional − expenses − fuel allocated), `Vehicle::mileage()`.

### 4.2 Enums — `app/Transport/Enums/`

`TripStatus` (draft, booked, loaded, in_transit, reached, delivered, closed, cancelled) with `allowedTransitions()`, `ExpenseCategory`, `VehicleOperationalStatus`, `OwnershipType`, `DriverStatus`, `MaintenanceType`, `MaintenanceStatus`, `InvoiceStatus`, `PaymentMethod`, `PaymentStatus`, `DocumentType` (vehicle/driver), `FuelType`.

`TripStatus::allowedTransitions()` is the single source of truth for the workflow and is consumed by both the controller and the UI payload.

### 4.3 Services — `app/Transport/Services/`

| Service | Responsibility |
|---|---|
| `NumberSequenceService` | `next(company, branch, docType, period)` under `lockForUpdate`; formats `TRP-YYYYMM-0001`, `TINV-…`, `TRC-…`, `WO-…`. |
| `TripService` | create/update with validation of vehicle+driver availability, cargo totals, `total_amount`/`due_amount` recalculation; `changeStatus()` with transition guard, status log, vehicle `operational_status` sync (booked → on_trip, delivered → available), odometer update. |
| `TripExpenseService` | saves an expense, posts voucher when `paid_by=company`, recalculates trip due. |
| `FuelService` | purchase entry + voucher; issue entry; consecutive-odometer mileage per vehicle; average rate. |
| `MaintenanceService` | work order lifecycle; parts lines → `inventory_masters`/`inventory_details` (`stock_out`, `purchase_price` = cost) inside `DB::transaction`; labour + parts voucher; next-service reminder. |
| `TransportPosting` | one place for every voucher leg; refuses unbalanced/zero-value; writes `main_trx_master` → `acc_transaction_master` → `acc_transaction_details`; returns `main_trx_id`. |
| `TransportInvoiceService` | builds invoice from a delivered/closed trip, raises voucher, prevents double invoicing (`uq_tms_inv_trip`). |
| `TransportPaymentService` | receipt against invoice or trip; updates `received_amount`/`due_amount`, invoice status; reversal on dishonour. |
| `TransportProfitService` | trip P&L, vehicle P&L, customer due/ageing — read-only aggregation, no caches. |
| `DocumentExpiryService` | vehicles + drivers + licenses expiring in 15/30 days for dashboard and the daily command. |

### 4.4 Voucher legs (posted by `TransportPosting`)

| Event | Voucher | Debit | Credit |
|---|---|---|---|
| Advance from customer | 1- receipt | Cash/Bank (`paid_from_coa4_id`) | `TMS_CUSTOMER_ADVANCE` |
| Invoice issued | own type `TINV` (new `acc_vr_type` id = prefix) | Customer receivable (party head) | `TMS_FREIGHT_INCOME` + `TMS_OTHER_INCOME` lines; `TMS_VAT_PAYABLE` if VAT |
| Advance applied at invoice | 5- journal | `TMS_CUSTOMER_ADVANCE` | Customer receivable |
| Payment received | 1- receipt | Cash/Bank (`account_coa4_id`) | Customer receivable |
| Trip expense paid by company | 2- payment | `TMS_<CATEGORY>_EXPENSE` | Cash/Bank |
| Trip expense paid by driver | 5- journal | `TMS_<CATEGORY>_EXPENSE` | `TMS_DRIVER_PAYABLE` |
| Driver settlement | 2- payment | `TMS_DRIVER_PAYABLE` | Cash/Bank |
| Fuel purchase | 2- payment | `TMS_FUEL_EXPENSE` | Cash/Bank or `TMS_SUPPLIER_PAYABLE` |
| Maintenance completed | 5- or 2- | `TMS_REPAIR_EXPENSE` (labour) + `TMS_PARTS_EXPENSE` | Cash/Bank or `TMS_GARAGE_PAYABLE` |

**COA heads (seeded by the patch command, found by sku):**
`TMS_FREIGHT_INCOME`, `TMS_OTHER_INCOME`, `TMS_CUSTOMER_ADVANCE`, `TMS_FUEL_EXPENSE`, `TMS_TOLL_EXPENSE`, `TMS_FOOD_EXPENSE`, `TMS_POLICE_EXPENSE`, `TMS_DRIVER_ALLOWANCE`, `TMS_REPAIR_EXPENSE`, `TMS_PARTS_EXPENSE`, `TMS_LOADING_EXPENSE`, `TMS_OTHER_EXPENSE`, `TMS_DRIVER_PAYABLE`, `TMS_GARAGE_PAYABLE`, `TMS_SUPPLIER_PAYABLE`, `TMS_VAT_PAYABLE`.

Rules: legs `ksort`ed before write; `main_trx_master.is_approved = '0'`; period guard `assertPeriodOpen`; nothing posts without `journal.create`.

**Own voucher types.** Maintenance parts issue (stock-out) gets a new `acc_vr_type` row whose id is also its prefix (next free id after checking every tenant — 25/26 are Product In/Out, 27–30 Production). **Transport invoices have their own voucher type (decided 2026-12-11)** — not `3-`/`10-`. It gets its own `acc_vr_type` row and prefix, a `VoucherPrintRegistry` case that opens the transport invoice print, and must be added to the Cash Book / Bank Book prefix lists and to any income/sales report UNION that should count freight income.

### 4.5 Model events / observers

- `Trip`: saving → recalc `total_amount`, `due_amount`, `total_km`; created → status log row.
- `VehicleDocument` / `DriverDocument`: saving → require `expiry_date` for alert-bearing types.
- `MaintenancePart`: deleting → reverse its stock row (only while the order is not approved).

---

## 5. Form Requests — `app/Transport/Http/Requests/`

One per write action, `authorize()` checking the permission through `CompanyRoleScope` (not `can()`) + company scope:

| Request | Key rules |
|---|---|
| `VehicleStoreRequest` / `VehicleUpdateRequest` | `vehicle_no` unique per company (ignore self), `vehicle_type_id` exists, `ownership_type` in enum, `capacity_*` numeric ≥ 0, `manufacture_year` 1950..current+1, `purchase_value` ≥ 0, `default_driver_id` same company, `operational_status` in enum |
| `VehicleDocumentRequest` | `doc_type` in enum, `expiry_date` after `issue_date`, file `mimes:pdf,jpg,jpeg,png`, max 5 MB |
| `DriverStoreRequest` / `DriverUpdateRequest` | `phone` required + BD format, `license_no` unique per company, `license_expiry` date, `driver_status` in enum, `employee_id` same company if set |
| `DriverDocumentRequest` | as vehicle documents |
| `TransportCustomerRequest` | `party_id` exists in `cust_party_infos` of this company, unique in `tms_customers`, `customer_type` in enum, `credit_limit` ≥ 0, `credit_days` 0..365 |
| `TripStoreRequest` | `customer_id`/`vehicle_id`/`driver_id` same company + active; vehicle `operational_status` ∈ {available}; driver `driver_status = active`; `loading_at` required; `expected_delivery_at` after `loading_at`; cargo numbers ≥ 0; `freight_amount` ≥ 0; `advance_amount` ≤ `freight_amount + additional_charges`; `return_trip_id` different trip of same customer |
| `TripUpdateRequest` | only while `trip_status ∈ {draft, booked}` |
| `TripStatusRequest` | `to_status`, transition allowed by enum, `cancel_reason` required for cancelled, `actual_delivery_at` required for delivered |
| `TripExpenseRequest` | `trip_id` exists, `category` in enum, `amount` > 0, `payment_method` in enum, `paid_from_coa4_id` required when `paid_by=company` |
| `TripDocumentRequest` | `doc_type` in enum, images/PDF, `receiver_name` required for `pod` |
| `FuelPurchaseRequest` | `liters` > 0, `rate` ≥ 0, `purchase_date` not in a closed period |
| `FuelIssueRequest` | `liters` > 0, `odometer` ≥ vehicle `current_odometer` |
| `MaintenanceStoreRequest` | vehicle active, `service_date`, odometer ≥ current, `maintenance_type` in enum |
| `MaintenanceApproveRequest` | `order_status` transition, parts stock available (409 with shortage list) |
| `InvoiceStoreRequest` | trip delivered/closed, no existing invoice for the trip, lines ≥ 1, `vat_percent` 0..15 |
| `PaymentStoreRequest` | `amount` > 0 and ≤ (invoice due | trip due), `account_coa4_id` a cash/bank head (source 7/8), cheque fields required when `method=cheque` |

---

## 6. Controllers and API routes

Namespace `App\Transport\Http\Controllers`. All routes under `api/transport`, middleware `auth:sanctum` + `ensure.user` + the existing permission middleware; permission listed per route in the table.

| Method | URI | Controller@method | Permission |
|---|---|---|---|
| GET | `/transport/dashboard` | `DashboardController@index` | `transport.dashboard.view` |
| GET/POST | `/transport/vehicle-types` · `/{id}` update/delete | `VehicleTypeController` | `transport.vehicle.view` / `.manage` |
| GET | `/transport/vehicles` | `VehicleController@index` (filters: type, status, search, expiry) | `transport.vehicle.view` |
| POST | `/transport/vehicles` | `@store` | `transport.vehicle.create` |
| GET | `/transport/vehicles/{id}` | `@show` (documents, maintenance, trips, fuel) | `transport.vehicle.view` |
| PUT | `/transport/vehicles/{id}` | `@update` | `transport.vehicle.edit` |
| DELETE | `/transport/vehicles/{id}` | `@destroy` (soft) | `transport.vehicle.delete` |
| GET/POST/PUT/DELETE | `/transport/vehicles/{id}/documents…` | `VehicleDocumentController` | `transport.vehicle.document` |
| GET | `/transport/drivers` · `/{id}` | `DriverController` | `transport.driver.view` |
| POST/PUT/DELETE | `/transport/drivers…` | `DriverController` | `transport.driver.create/edit/delete` |
| GET/POST/PUT/DELETE | `/transport/drivers/{id}/documents…` | `DriverDocumentController` | `transport.driver.document` |
| GET | `/transport/customers` · `/{id}` | `TransportCustomerController` | `transport.customer.view` |
| POST/PUT/DELETE | `/transport/customers…` | `TransportCustomerController` | `transport.customer.create/edit/delete` |
| GET | `/transport/customers/ddl` | `TransportCustomerController@ddl` | `transport.customer.view` |
| GET | `/transport/trips` | `TripController@index` | `transport.trip.view` |
| POST | `/transport/trips` | `@store` | `transport.trip.create` |
| GET/PUT/DELETE | `/transport/trips/{id}` | `@show/@update/@destroy` | `transport.trip.view/edit/delete` |
| POST | `/transport/trips/{id}/status` | `@changeStatus` | `transport.trip.status` |
| GET | `/transport/trips/{id}/expenses` · POST · DELETE `/{expenseId}` | `TripExpenseController` | `transport.expense.view/create/delete` |
| GET/POST/DELETE | `/transport/trips/{id}/documents…` | `TripDocumentController` | `transport.trip.document` |
| GET | `/transport/fuel/stations` · POST/PUT/DELETE | `FuelStationController` | `transport.fuel.view/manage` |
| GET/POST/DELETE | `/transport/fuel/purchases…` | `FuelPurchaseController` | `transport.fuel.create` |
| GET/POST/DELETE | `/transport/fuel/issues…` | `FuelIssueController` | `transport.fuel.create` |
| GET | `/transport/fuel/efficiency` | `FuelReportController@efficiency` | `transport.report.view` |
| GET | `/transport/maintenance` | `MaintenanceController@index` | `transport.maintenance.view` |
| POST | `/transport/maintenance` | `@store` | `transport.maintenance.create` |
| GET/PUT | `/transport/maintenance/{id}` | `@show/@update` | `transport.maintenance.edit` |
| POST | `/transport/maintenance/{id}/approve` | `@approve` (stock + voucher) | `transport.maintenance.approve` |
| POST | `/transport/maintenance/{id}/cancel` | `@cancel` | `transport.maintenance.edit` |
| GET | `/transport/invoices` · `/{id}` | `TransportInvoiceController` | `transport.invoice.view` |
| POST | `/transport/invoices` | `@store` (from trip) | `transport.invoice.create` |
| POST | `/transport/invoices/{id}/cancel` | `@cancel` (reversal voucher) | `transport.invoice.cancel` |
| GET | `/transport/payments` | `TransportPaymentController@index` | `transport.payment.view` |
| POST | `/transport/payments` | `@store` | `transport.payment.create` |
| POST | `/transport/payments/{id}/dishonour` | `@dishonour` (reverse voucher) | `transport.payment.edit` |
| GET | `/transport/reports/trip-register` | `TransportReportController@tripRegister` | `transport.report.view` |
| GET | `/transport/reports/vehicle-profitability` | `@vehicleProfitability` | `transport.report.view` |
| GET | `/transport/reports/driver-performance` | `@driverPerformance` | `transport.report.view` |
| GET | `/transport/reports/customer-trips` | `@customerTrips` | `transport.report.view` |
| GET | `/transport/reports/customer-due-ageing` | `@customerDueAgeing` | `transport.report.view` |
| GET | `/transport/reports/fuel-efficiency` | `@fuelEfficiency` | `transport.report.view` |
| GET | `/transport/reports/maintenance-cost` | `@maintenanceCost` | `transport.report.view` |
| GET | `/transport/reports/income-expense` | `@incomeExpense` | `transport.report.view` |
| GET | `/transport/reports/vehicle-utilization` | `@vehicleUtilization` | `transport.report.view` |
| GET | `/transport/reports/document-expiry` | `@documentExpiry` | `transport.report.view` |

**Response envelope** matches the app: `{ success, message, data: { data } }` (paginated) or `{ success, message, data }` (single). Resources unwrap to that shape.

**Resources** — `app/Transport/Http/Resources/`: `VehicleResource`, `VehicleDetailResource`, `DriverResource`, `DriverDetailResource`, `TransportCustomerResource`, `TripResource`, `TripDetailResource` (expenses, documents, status log, invoice), `TripExpenseResource`, `FuelPurchaseResource`, `FuelIssueResource`, `MaintenanceResource`, `InvoiceResource`, `InvoiceItemResource`, `PaymentResource`, `DashboardResource`, plus one resource per report row (thin arrays).

**Permissions to register** (both SQL and patch command):
`transport.dashboard.view`, `transport.vehicle.view/create/edit/delete/document`, `transport.driver.view/create/edit/delete/document`, `transport.customer.view/create/edit/delete`, `transport.trip.view/create/edit/delete/status/document`, `transport.expense.view/create/delete`, `transport.fuel.view/create/manage`, `transport.maintenance.view/create/edit/approve`, `transport.invoice.view/create/cancel`, `transport.payment.view/create/edit`, `transport.report.view`, `transport.settings.manage`.

---

## 7. Scheduled jobs & notifications

| Job | Schedule | Effect |
|---|---|---|
| `tms:document-expiry-alert` | daily 08:00 (Asia/Dhaka) | vehicles (fitness/tax/insurance/permit), driver licenses expiring in 15/30 days → existing in-app notification. **No SMS** unless the owner approves it after seeing the per-message cost. |
| `tms:service-due-alert` | daily | maintenance `next_service_date` / `next_service_km` within threshold |
| `tms:trip-overdue-alert` | daily | `in_transit`/`reached` trips past `expected_delivery_at` |

Implemented in `app/Transport/Console/Commands/`, registered in `routes/console.php`.

**The scheduler is not running on client servers** (no cron calls `schedule:run`). So nothing correct may depend on these jobs: the dashboard, the Document Expiry report and the vehicle/driver screens compute expiry, service-due and overdue **on read**. The jobs only add notifications if a cron is ever set up.

---

## 8. React frontend structure

Root: `src/components/modules/transport/`

```
transport/
  dashboard/TransportDashboard.tsx
  vehicles/VehicleList.tsx | VehicleForm.tsx | VehicleView.tsx | VehicleDocumentsTab.tsx
  drivers/DriverList.tsx | DriverForm.tsx | DriverView.tsx | DriverDocumentsTab.tsx
  customers/CustomerList.tsx | CustomerForm.tsx | CustomerView.tsx
  trips/TripList.tsx | TripForm.tsx | TripView.tsx
  trips/TripStatusStepper.tsx | TripExpensesPanel.tsx | TripPodPanel.tsx
  fuel/FuelPurchaseList.tsx | FuelPurchaseForm.tsx | FuelIssueForm.tsx
       FuelStationList.tsx | FuelEfficiencyReport.tsx
  maintenance/MaintenanceList.tsx | MaintenanceForm.tsx | MaintenancePartsPanel.tsx
  billing/InvoiceList.tsx | InvoiceForm.tsx | InvoiceView.tsx
          PaymentList.tsx | PaymentForm.tsx
  reports/ TripRegister.tsx | VehicleProfitability.tsx | DriverPerformance.tsx |
           CustomerTrips.tsx | CustomerDueAgeing.tsx | FuelEfficiency.tsx |
           MaintenanceCost.tsx | IncomeExpense.tsx | VehicleUtilization.tsx | DocumentExpiry.tsx
  transportShared.tsx      // unwrap, failToast, money/date formatters, status meta
  transportSlice.tsx       // thunks per §4.3 endpoint group
  types.ts
```

Screen patterns to copy from existing modules:
- List page = own route; form = separate page reading `useParams().id` (like `QuotationForm`); detail = own route with in-page tabs.
- Table markup hand-rolled (`th`/`td` Tailwind classes as in `QuotationList`); filters: `InputDatePicker`, `DropdownCommon`/`DdlMultiline`, `Pagination`.
- Money/date via existing helpers; Bangla digits handled by `InputDatePicker`/`mapper`.
- Modals for status change, POD upload, payment entry — `ConfirmModal` idiom (`if (!show) return null`, `useEscapeClose`).
- Trip view uses `TripStatusStepper` driven by the same transition map the API returns (no duplicated rules).

### 8.1 Wiring checklist (each screen must hit all of these)

1. `src/components/services/apiRoutes.tsx` — `API_TRANSPORT_*` constants, comment header `// Transport Management System`.
2. `src/components/services/appRoutes.tsx` — `transport_dashboard`, `transport_vehicles`, `transport_vehicle_edit: '/transport/vehicles/:id'`, … (one per screen).
3. `src/App.tsx` — eager imports + nested `<Route>` under `<RequirePermission anyOf={['transport.…']}>`.
4. `src/components/services/tabGroups.ts` — `TMS_FLEET_TABS`, `TMS_TRIPS_TABS`, `TMS_BILLING_TABS`, `TMS_REPORTS_TABS`.
5. `src/components/Sidebar/index.tsx` — `transport` group + `menuId="transport"`, icon, sub-links from the tab groups; `SIDEBAR_MENUS` / `SIDEBAR_SUBMENUS` / `SIDEBAR_MENU_ICONS`. **Transport Dashboard goes in the main Dashboard group** (after the main Dashboard, in `SIDEBAR_MENUS.dashboard` + `MENU_ROUTES.dashboard`); the Transport group itself has no "Dashboard" line.
6. `src/components/Sidebar/menuPermissions.ts` — `transport: ['transport.dashboard.view', 'transport.trip.view', …]` (a key missing here hides the menu silently).
7. `src/components/Sidebar/menuRoutes.ts` — path prefixes.
8. `src/components/modules/branch/branchModules.ts` — `transport` → `transport_module` meta flag.
9. `src/components/Header/globalSearchItems.ts` — one line per screen.
10. `src/store.tsx` — register `transport: transportSlice`.
11. `src/components/help/helpTopicForPath.ts` — route → topic map.
12. `public/help/transport.json` + `"transport"` entry in `public/help/index.json` + rows in `docs/help-coverage.md`.
13. `src/locales/en/common.json` + `src/locales/bn/common.json` — `"transport": { … }` block; then `npm run i18n:check` and `npm run i18n:mobile`.
14. `src/components/modules/vouchers/VoucherPrintRegistry.tsx` — a `case` for every new voucher prefix.
15. `npm run help:check` and `npm run build` must pass (`build` does not type-check; run `tsc --noEmit` on the new files too).

### 8.2 Dashboard (role-based)

Cards: total/available/on-trip vehicles, today's trips, today's income, today's expense, total outstanding due, documents expiring in 30 days, top vehicles/drivers by trips or profit. Charts: monthly income vs expense (ApexCharts, as elsewhere). Data from `GET /transport/dashboard` with `from`/`to` params; cards that are positions (outstanding due) ignore `from` and the screen labels them as such.

---

## 9. Phases

**Phase 0 — Foundation**
- `app/Transport` skeleton, enums, models, base scopes.
- `database/sql/transport_module.sql` + `runTransportSchema()` in `patch:add-unit-type` (tables, `acc_vr_type` rows, COA skus, permissions + role grants).
- `transport_module` branch meta flag; API prefix in `BranchModuleEnabled`; empty `routes/api.php` group.

**Phase 1 — Fleet, Drivers, Customers**
- Vehicle type/vehicle/document CRUD + file upload (private disk, signed URL reader).
- Driver/document CRUD; HRMS employee link.
- `tms_customers` profile over `cust_party_infos`; credit limit surfaced.
- React: vehicle list/form/view (documents tab), driver list/form/view, customer list/form.
- Sidebar group, routes, permissions, help topic, i18n keys.

**Phase 2 — Trips**
- `NumberSequenceService`, `TripService` (availability checks, totals), status workflow + logs, vehicle status sync.
- Expenses (with/without voucher), POD upload + signature, return-load link.
- React: trip list (filters: status, date, vehicle, driver, customer), trip form, trip view with stepper/expenses/POD.

**Phase 3 — Fuel & Maintenance**
- Fuel stations, purchases (voucher), issues, mileage calculation.
- Maintenance work orders, parts from inventory (`inventory_details` stock_out, type 31), labour+parts voucher, next-service reminders.
- React: fuel screens, maintenance list/form with parts picker (ProductDropdown), vehicle maintenance history.

**Phase 4 — Billing & Payments**
- Trip → invoice, invoice items, advance application, payments, dishonour reversal.
- React: invoice list/form/view (print), payment list/form.
- Customer due/ageing visible on customer view.

**Phase 5 — Dashboard & Reports**
- Dashboard endpoint + screen; nine report endpoints + screens with Excel (existing `xlsx`) and PDF (dompdf) export.
- Document-expiry dashboard block.

**Phase 6 — Alerts, hardening, docs**
- Scheduled commands + notifications; activity logging on status changes, invoice, payment.
- Feature tests; permission rollout docs; mobile API notes if the mobile app needs TMS read endpoints.

---

## 10. Verification

**Backend**
1. Run `php artisan patch:add-unit-type` on a copy of a tenant DB **twice** — the second run must only say "already present — skipped".
2. `php artisan route:list --path=transport` — every route present with its middleware.
3. Feature tests:
   - workflow: draft→booked→…→closed allowed, illegal jumps 422, cancel requires reason;
   - vehicle availability: a trip cannot book an `under_maintenance` vehicle; status changes sync;
   - invoice: second invoice for the same trip returns 409; voucher legs balance to zero (assert debit total = credit total);
   - payment: overpayment refused; invoice status moves issued → partly_paid → paid;
   - maintenance approve: stock_out row written with the right qty and `purchase_price`, shortage returns 409 and writes nothing;
   - mileage: consecutive odometer readings produce expected km/L;
   - due/ageing: figures reconcile with `tms_invoices` minus `tms_payments`.
4. On a copy of a tenant DB: create a trip, invoice, payment, maintenance order; open the existing Ledger / Due List / Stock reports and confirm the same figures appear (no parallel bookkeeping).

**Frontend**
1. `npm run build`
2. `npm run i18n:check` (all `t('transport.…')` keys exist in `src/locales/en/common.json`)
3. `npm run help:check` (topic exists, route row in `docs/help-coverage.md`, `HelmetTitle` present)
4. `npm run date:check`
5. Manual: menu hidden without permission and with `transport_module` off; visible for a role granted `transport.trip.view`; phone/tablet layout at 390/768/1280 px; Bangla labels on all new screens.

---

## 11. Open items to confirm at implementation

1. Whether `nwidart/laravel-modules` exists (moves the tree, changes nothing else).
2. Exact HRMS employees table name and key for `employee_id`.
3. The next free `acc_vr_type` id on every tenant DB (25/26 Product In/Out, 27–30 Production); ids for the parts-issue and transport-invoice types.
4. ~~Fuel accounting~~ — **decided 2026-12-11: fuel is expensed at purchase.** Fuel issues are a litres/mileage record only, never a second expense. No `tms_fuel_stock_mode` flag; `tms_fuel_issues.source` stays `'purchase'`.
5. VAT: transport services may be exempt in the tenant's jurisdiction — `vat_percent` defaults to 0 and the VAT head is only touched when non-zero.
6. Whether vehicle purchase should create a fixed-asset register row (link only; asset module already exists).
