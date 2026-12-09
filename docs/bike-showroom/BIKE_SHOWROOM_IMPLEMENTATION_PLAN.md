# Bike Showroom মডিউল — বিস্তারিত বাস্তবায়ন পরিকল্পনা (CashBookBD ERP)

**তারিখ:** ২০২৬-১২-০৯
**অবস্থা:** পরিকল্পনা মাত্র — কোনো ফিচার implement, migration run বা database পরিবর্তন করা হয়নি।
**Frontend repo:** `F:\All_Database\cashbookbd_react` (React + Vite + Redux-thunk + axios)
**Backend repo:** Laravel `cashbook_api`, `F:\All_Database\www\cashbook_api`। সংশ্লিষ্ট routes, branch settings ও sales controller source দেখা হয়েছে।
**যাচাই-সীমা:** tenant schema, voucher legs, stock posting ও reversal test database-এ যাচাই করে backend contract চূড়ান্ত করতে হবে।

> §৫-এর নতুন showroom tables ও endpoints প্রস্তাবিত।

---

## ১. বর্তমান CashBookBD বিশ্লেষণ

### ১.১ প্ল্যাটফর্ম কাঠামো (এক নজরে)

CashBookBD একটি **multi-company, multi-branch ERP**, যেখানে প্রতি কোম্পানির জন্য আলাদা tenant database (`docs/tenant-model-is-per-client-database-copy.md`)। সব লেনদেন **branch-scoped**; branch = auth user-এর `branch_id` (কিছু report-এ explicit `branch_id`)। Branch-এর ব্যবসায়িক আচরণ server-computed boolean দিয়ে ঠিক হয় (`is_trading`, `is_tiles_and_sanitary`, `is_real_estate`...) — numeric `business_type_id` install-ভেদে ভিন্ন হয় বলে ভরসা করা হয় না।

### ১.২ ডাবল-এন্ট্রি হিসাবের মেরুদণ্ড (backend)

```
main_trx_master            → একটি voucher (company_id, branch_id, vr_no, vr_date,
                             voucher_type=prefix, transaction_type, status, is_approved,
                             approved_by, approved_date, manual_voucher_no, combined_number)
  └ acc_transaction_master → voucher-এর ভেতরের একটি transaction (main_trx_id,
                             voucher_type_id: 1 Cash / 2 Bank / 3 Journal / 4 Non-Accounts,
                             is_approved, financial_year_id)
       └ acc_transaction_details → প্রতিটি leg (coa4_id, debit, credit, trx_mstr_id)
```

- **Voucher prefix (`main_trx_master.voucher_type`)**: `1` Cash/Bank Receipt, `2` Cash/Bank Payment, `3` Sales, `4` Purchase, `5` Journal, `9` Credit Purchase, `10` Credit Sales, `12` Purchase Return, `13` Sales Return, `24` Delivery, `25` Product In, `26` Product Out।
- **⚠️ দুই ভিন্ন `voucher_type` space**: `main_trx_master.voucher_type` = prefix; `acc_transaction_master.voucher_type_id` = 1 Cash / 2 Bank / 3 Journal / 4 Non-Accounts। গুলিয়ে ফেলা যাবে না।
- Convenience `foundData()` envelope: `{success, message, data:{data, transaction_date?}}` → frontend `res.data.data.data` পড়ে।

### ১.৩ Chart of Accounts (CoA) ও গুরুত্বপূর্ণ fixed head

CoA ৪ স্তর: L1 (Assets/Liabilities/Income/Expense) → L2 → L3 (group head) → **L4 = posting account / ledger head**। L4-এ `company_id = null` মানে shared/global head।

| জিনিস | মান / নিয়ম |
|---|---|
| Cash L3 group | `1` (একমাত্র L4 = **coa4 17** “Cash”) |
| Bank L3 group | `2` |
| Mobile banking L3 | `28` |
| Purchase trading head | L3 id `9` |
| Discount (sales) | coa4 `23` |
| TDS/VAT | coa4 `41` |
| Service charge | coa4 `42` |
| Purchase discount | coa4 `40` |
| Carrying inward (freight) | coa4 `197`/`198` |
| Party types (`cust_party_types`) | `1` Customer, `2` Supplier, `3` Customer+Supplier, `4` Advance |

**Receivable/Payable কোনো আলাদা টেবিল নয়** — এটি একটি head-এর `SUM(debit)-SUM(credit)`; sign দিয়ে customer (debit>0) বা supplier (credit>0) বের করা হয়। **Customer Advance = customer head-এর negative (credit) ব্যালেন্স** (`max(-balance,0)`), আলাদা advance ledger নেই।

### ১.৪ বিদ্যমান Product ও Inventory

| বিষয় | বাস্তবতা | ফাইল |
|---|---|---|
| Product master | `product_items`: name, code, brand (`manufacture_id`), category, group, purchase/sales price, unit, warranty, measurement/package, opening | `modules/product/AddProduct.tsx` (Add+Edit একই), `Product.tsx` (list) |
| Brand | `brands` | `product/brand/Brands.tsx` |
| Category / Group / Unit / PackSize | আলাদা master | `category/`, `productgroup/`, `product/unit/`, `packsize/` |
| Stock | **quantity per (product, branch) [+ per godown]**; `current_stock` server-computed | `Product.tsx`, `StockAlertProducts.tsx` |
| Serial/IMEI | **শুধু newline-separated string** (`serial_no`), কোনো unit entity/status/uniqueness নেই | `Product.tsx`, `reports/imei-stock/ImeiStock.tsx` |
| FIFO costing | পুরোপুরি **server-side**; frontend শুধু দেখায় | `production/BatchCosting.tsx`, comments in `ProductionEntry.tsx` |
| Landed cost allocator | একমাত্র frontend-implemented cost allocation — import মডিউলে | `import/landedCost.js` + `scripts/check-landed-cost.mjs` |
| Warehouse/Godown | `godown_id` invoice line-এ; warehouse CRUD screen নেই, শুধু DDL | `warehouse/ddlWarehouseSlider.tsx` |
| **Per-unit model precedent** | Asset Register — এক physical thing = এক row (deliberately stock/FIFO bypass) | `asset/AssetItemsTab.tsx` |

### ১.৫ Purchase flow

- **Purchase Invoice** (`invoices/purchase/*`, মূলত `TradingBusinessPurchase.tsx`): server-side সব posting; cash/bank = `4-` series, credit = `9-` series। Header charge → fixed coa4 (carrying 197/198, tds/vat 41, service 42, discount 40)। Line-এ **per-line discount/VAT নেই**; `serial_no` response-এ আসে কিন্তু ইনপুট নেই।
- **Purchase Advance** (`purchase-advance/`): ⚠️ এটি **employee (staff buyer)-কে advance**, supplier-কে নয়। direction = balance-এর sign। কোনো supplier advance screen নেই।
- **Purchase Return** (`invoices/purchase/TilesBusinessPurchaseReturn.tsx`): `12-` debit note; payload key invoice-এর থেকে আলাদা (`supplier_id/total/netpayment/table_data[{code,qty,price,godown}]`)।
- **Product In / Product Out** (`product-in/`, `product-out/`): শুধু stock slip, **কোনো voucher/টাকা নেই**।
- **Import** (`import/`): LC purchase; landed cost allocation, post করলে purchase voucher + cost journals।

### ১.৬ Sales / Delivery / Order flow

- **Sales Invoice** (`invoices/sales/*`): `acType='3'` party; cash = coa4 17 (receivedAmt auto), bank/mobile আলাদা voucher। Header discount/charges; per-line discount/VAT নেই। `3-` (paid) বা `10-` (credit)। Server posting।
- **Deduct-on-delivery**: শুধু Tiles form-এ `invoice_deducts_stock` toggle + `deduct_stock_on_delivery` branch setting। Laravel `ElectronicsSalesController`-এও setting validation আছে। Delivery মডিউল (`delivery/`) invoice-ভিত্তিক partial/complete/cancel challan; per-line `pending = ordered − delivered − cancelled`। **কোনো reservation ledger নেই।**
- **Order / Quotation**: commitment মাত্র, ledger/stock নয়; invoice-এ convert হয় (`multi_product_order`, `?quotation=` — শুধু Tiles-এ wired)।
- **Unit-sale precedent (সবচেয়ে কাছাকাছি)**: `real-estate/sales/UnitSalePage.tsx` — `payment_mode` (CASH/BKASH/NAGAD/ROCKET/UPAY/BANK_TRANSFER/CHEQUE/POS_CARD/MOBILE_BANKING/OTHERS), money receipt, booking/down-payment/installment charge items।

### ১.৭ Installment

- **Generic, এক flat schedule table** যা `main_trx_id` (sales invoice) + customer-এ keyed। কোনো EMI product/principal/interest/moratorium model নেই।
- Fields: `installment_no, due_date, amount, paid_amount, due_amount, status, overdue (derived)`। Status vocabulary: `overdue | pending | upcoming | partial`।
- Endpoints: `/accounts/installment/{details,filter,employees,details/{id},received,early-payment/apply}`, `POST /voucher-settings/installment-destroy`।
- Producer: Electronics invoice “Installment Sale” switch; Real-estate unit sale।
- **⚠️ Shared** — showroom schedule এখানে লিখলে generic Due Installment report-েও দেখাবে, scope করা লাগবে।

### ১.৮ Branch transfer, Roles, Approval

- **Stock branch transfer** (`warehouse-transfer/`, `warehouse-received/`): issue challan → receive; `transfer_status` 1 In Transit / 2 Partial / 3 Received। Rate display-only (server FIFO)। **Inter-branch **money** transfer** (`inter-branch-transfer/`) আলাদা।
- **Permission**: flat dotted key (যেমন `delivery.view`, `purchase.advance.create`), `settings.data.permissions` থেকে `hasPermission(perms,'x.y')`; super admin `'*'`। CRUD matrix নেই — প্রতিটি action আলাদা key।
- **Branch module switch**: `modules/branch/branchModules.ts` `BRANCH_MODULES` + `isModuleOn(branch,menu)` + `moduleOffFor`; `AddBranch.tsx`-এর “Modules” step।
- **Approval**: `main_trx_master.is_approved/approved_by/approved_date`; Approval Center (`/approval-center/{summary,action,audit}`) + voucher-approval date-range। approved voucher edit/reverse lock।

### ১.৯ নতুন module wiring (কোথায় কী যোগ হয়)

1. `src/components/services/appRoutes.tsx` — path।
2. `src/components/services/apiRoutes.tsx` — endpoint const।
3. `src/App.tsx` — route + `<RequirePermission anyOf={[...]}>`।
4. `src/components/services/tabGroups.ts` — tab group (একাধিক route এক পেজে হলে)।
5. `src/components/Sidebar/index.tsx` — `SIDEBAR_SUBMENUS`, `SIDEBAR_MENUS`, `SIDEBAR_MENU_ICONS`, JSX block (৪ জায়গা)।
6. `src/components/Sidebar/menuPermissions.ts` + `menuRoutes.ts`।
7. `src/components/modules/branch/branchModules.ts` — branch switch।
8. `src/components/Header/globalSearchItems.ts`।
9. `src/locales/{en,bn}/showroom.json` (namespace auto-glob) + `menuLabel`।
10. `public/help/showroom.json` + `public/help/index.json` + `helpTopicForPath.ts` + `docs/help-coverage.md`।

### ১.১০ Reuse / Extend / New — সিদ্ধান্ত

| ক্ষেত্র | সিদ্ধান্ত | ভিত্তি |
|---|---|---|
| Double-entry, voucher, ledger | **Reuse** (হুবহু) | `main_trx_master` chain, server posting |
| Product/Brand/Category/Unit master | **Reuse** (বাইকের Model/Variant = product; Brand = brand) | `product_items` |
| Purchase invoice posting | **Reuse + extend** (unit intake hook) | `TradingBusinessPurchase` |
| Sales invoice + delivery | **Reuse + extend** (unit binding) | `delivery/`, `invoice_deducts_stock` |
| Installment engine | **Reuse + extend** (scope + EMI rules) | `installment/` |
| Customer advance | **Reuse** (party negative balance) | `cust_party_infos` |
| Branch (stock) transfer | **Reuse + extend** (unit rows) | `warehouse-transfer/` |
| Approval | **Reuse** (Approval Center) | `approval-center/` |
| Branch module switch + menu | **Reuse pattern** (new key) | `branchModules.ts` |
| **Physical bike unit + status lifecycle** | **New** (`showroom_units`) | কোনো unit entity নেই |
| **Booking + advance** | **New** (`showroom_bookings`) | নেই (real-estate ছাড়া) |
| **Registration + documents** | **New** | নেই |
| **Lender finance / settlement** | **New** | নেই |
| **Warranty/service/job card** | **New (পরবর্তী phase)** | নেই |

---

## ২. শোরুমের ব্যবসায়িক কার্যপ্রবাহ

নিচে প্রতিটি flow-এর ধাপ, status, ভূমিকা, validation ও exception। **Unit status lifecycle** (কেন্দ্রীয়):

```
in_stock → booked → invoiced → delivered
in_stock → invoiced (সরাসরি বিক্রি), booked → in_stock (expiry/cancel)
invoiced → in_stock অথবা booked (pre-delivery cancellation)
in_stock → in_transit → in_stock (গন্তব্য branch)
in_stock → returned_out (supplier return), delivered → returned → in_stock (অনুমোদিত restock)
```

### ২.১ Motorcycle Stock (unit-level)

- **Model/Variant** = একটি `product_items` row (brand = `manufacture_id`)। **CC, Model Year, ফুয়েল/ট্রান্সমিশন** = `showroom_model_specs` companion table। **Color** = unit-level (এবং spec-এ available colors তালিকা)।
- প্রতিটি বাইক = `showroom_units` row: `chassis_no` (unique per company), `engine_no` (unique per company), `color`, `model_year`, `unit_cost`, `status`, `branch_id`, `warehouse_id`।
- **ধাপ:** Purchase intake → `in_stock` → ঐচ্ছিক `booked` → `invoiced` → `delivered`। Registration ও settlement-এর status নিজ নিজ record-এ থাকবে।
- **Validation:** chassis/engine unique (DB unique index + server check); model/variant অবশ্যই বিদ্যমান product; একই chassis দুইবার entry দিলে reject।
- **পুরোনো stock import/migrate:** Stock আগে posted থাকলে existing posting reference-এ unit link করুন এবং product/branch/godown অনুযায়ী quantity ও value মিলিয়ে নিন। নতুন opening balance হলে opening posting ও unit creation একই transaction-এ করুন। Preview-তে duplicate ও mismatch দেখান। একই batch retry-তে নতুন posting ঠেকান।
- **ভুল entry সংশোধন:** `in_stock` অবস্থায় chassis/engine/cost editable (audit log সহ)। `booked`+ হলে শুধু flag/notes editable; chassis/engine পরিবর্তন করতে stock correction workflow (old unit reverse + new unit)।
- **ভূমিকা:** Inventory Staff (entry), Branch Manager (correction approve)।

### ২.২ Purchase ও Stock Intake

- **ধাপ:**
  1. Supplier/Distributor নির্বাচন, purchase invoice (`9-` credit বা `4-` paid)। quantity = কত বাইক।
  2. **Unit Intake:** প্রতি purchased quantity-এর জন্য chassis/engine/color/cost entry। unit count = purchased qty মিলতে হবে (অথবা আংশিক delivery আলাদা invoice)।
   3. Freight/অন্যান্য খরচ value/qty অনুযায়ী একবার allocate করুন। Unit cost চার দশমিক পর্যন্ত রাখুন এবং rounding remainder বরাদ্দ করে মোট cost posted inventory value-এর সঙ্গে মেলান।
  4. Payable: auto (purchase voucher)।
  5. Purchase return: `12-` + unit status reverse (আগে বিক্রি না হলে `in_stock`→`returned_out`)।
- **Status:** unit `in_stock`। Partial delivery: চালান-প্রতি intake।
- **Validation:** unique chassis/engine; cost ≥ 0; qty match।
- **Exception:** Duplicate chassis/engine, negative cost বা quantity mismatch হলে intake reject করুন। Purchase posting, stock movement ও unit creation একই transaction-এ হবে। আগে posted purchase attach করলে existing posting-এর সঙ্গে unit link করুন।
- **ভূমিকা:** Inventory Staff (intake), Accountant (cost), Branch Manager (approve)।

### ২.৩ Booking ও Advance

- **ধাপ:**
  1. Customer select; model/variant/color; 특정 unit reserve (optional) নাকি general model booking।
  2. Booking advance receipt → **cash/bank receipt voucher `1-`** credited to customer head (= customer advance/negative balance)।
  3. Unit reserve হলে unit.status `booked`, `booking_id` set।
   4. **Expiry (MVP):** scheduled job booking ও unit lock করে booking `expired` করবে এবং unit release করবে। Conversion ও নতুন reservation-এর সময়ও expiry যাচাই করুন। Advance refund approval-এর জন্য অবশিষ্ট টাকা দৃশ্যমান থাকবে।
   5. **Cancellation/refund:** সক্রিয় booking cancel করলে unit release করুন। Active booking cancellation বা expired booking refund-এর ক্ষেত্রে অনুমোদিত amount-এর `2-` voucher দিন। Cap হবে posted receipts থেকে আগের refund ও net applied advance বাদ দিয়ে অবশিষ্ট টাকা।
  6. **Invoice conversion:** advance **আবার cash receipt হিসেবে post হবে না**; invoice-এ customer head debit হয়ে বিদ্যমান credit (advance) offset করবে।
- **Status:** booking `active | expired | cancelled | converted`।
- **Validation:** advance ≤ expected price; expired booking-এ আর convert নয়; এক unit-এ একই সময়ে এক booking।
- **Exception:** booking ও unit lock করে scope, customer, model, expiry ও binding যাচাই করুন। Converted booking-এর advance সংশোধন invoice reversal flow দিয়ে হবে।
- **ভূমিকা:** Salesperson (booking), Cashier (receipt), Branch Manager (cancel/refund approval)।

### ২.৪ Sales ও Delivery

- **ধাপ:**
  1. Cash/Bank/MFS/Credit/Finance mode; discount; accessories (quantity product) একই invoice-এ।
  2. নির্দিষ্ট unit(গুলো) select → invoice line-এ `serial_no = chassis/engine`, unit.status `invoiced`, `sales_main_trx_id` set।
  3. Invoice save → **বিদ্যমান server sales posting reuse** (Dr Cash/Customer / Cr Sales + COGS/Inventory)। Stock deduction: `invoice_deducts_stock='0'` হলে Delivery-তে, নাহলে invoice-এ।
  4. **Delivery:** unit physical custody invoice-এর পরও showroom-এ; delivery challan confirm হলে unit `delivered`।
  5. **একই chassis দুইবার বিক্রি নিষিদ্ধ:** unique + row lock + `status != in_stock/booked` হলে sale block।
- **Status:** unit `booked→invoiced→delivered`; invoice paid/partial/credit; delivery pending/partial/complete।
- **Validation:** unit branch = invoice branch; chassis unique per sale; discount authority।
- **Exception:** Invoiced-but-undelivered unit custody report-এ থাকবে। Delivery-এর আগে অনুমোদিত cancellation-এ invoice, সংশ্লিষ্ট collection, stock/COGS ও advance allocation reverse করুন। Booking তখনও eligible হলে restore করুন। অন্য ক্ষেত্রে unit release করে অবশিষ্ট advance refund-এর জন্য দেখান। MVP-তে delivered invoice cancel/return block থাকবে।
- **ভূমিকা:** Salesperson (sale), Cashier (money), Inventory (delivery), Branch Manager (discount/credit approve)।

### ২.৫ Finance ও Installment (দুই আলাদা workflow)

**A. শোরুমের নিজস্ব কিস্তি (in-house EMI):**
- Down payment + EMI schedule (reuse `installment` engine, scope=showroom)।
- Interest/late fee **configurable** (`showroom_finance_settings`: profit rate, late fee type flat/percent, grace days)।
- Partial/late payment, outstanding, overdue report। Early settlement → early-payment apply (reuse)।
- **Posting:** EMI collection = `1-` receipt (credit customer) + optional late fee income journal।

**B. Third-party lender financing:**
- Lender approval reference capture; down payment customer দেয়; বাকি lender settle করে।
- **Posting:** Dr Lender receivable / Cr Sales (বিক্রয়ের সময়); lender settlement এ Dr Cash/Bank / Cr Lender receivable। Customer-এর কোনো receivable থাকে না (down payment ছাড়া)।
- Lender settlement / early settlement / overdue (lender → showroom) tracking।
- **Status:** finance `pending | approved | settled | overdue`।
- **Exception:** lender reject → finance void, unit release; over-settlement block; double settlement dedup (idempotency)।
- **ভূমিকা:** Salesperson (finance entry), Accountant (settlement), Branch Manager (approve)।

### ২.৬ Registration ও Customer Documents

- **ধাপ:** delivery-এর পর BRTA registration tracking; document checklist (NID, photo, form, invoice copy, ...); fee collection; **সরকারি ফি ও showroom service charge আলাদা হিসাব**; pending documents; handover status।
- **⚠️ কোনো সরকারি ফি/নিয়ম/integration hardcode করা হবে না** — সব configurable/entry-based; BRTA integration পরবর্তী সিদ্ধান্ত।
- **Status:** registration `pending | docs_due | submitted | registered | handed_over`।
- **Posting:** সরকারি ফি সংগ্রহে Dr Cash/Bank · Cr Govt fee payable। কর্তৃপক্ষকে পরিশোধে Dr Govt fee payable · Cr Cash/Bank। Showroom service fee-তে Dr Customer/Cash · Cr Service income। Customer সরাসরি কর্তৃপক্ষকে দিলে payment reference track করুন।
- **Privacy:** document PII → restricted permission + private file storage + access audit।
- **ভূমিকা:** Salesperson/Registration Desk (entry), Accountant (fee), Branch Manager (handover)।

### ২.৭ Sales Return, Exchange ও Branch Transfer

- **Return (স্তরভেদে):**
  - Invoice-এর আগে → booking cancel/release। Delivery-এর আগে invoice cancellation → §২.৪।
  - Delivery-এর পরে, registration-এর আগে → return voucher (`13-`) + unit `returned` (restock/refurbish status)।
  - Registration-এর পরে → ⚠️ নিয়ম-নির্ভর (deed/registration reversal), default block + manager approval।
- **Exchange/Replacement:** return (পুরোনো) + নতুন sale (নতুন unit); voucher reversal + unit status।
- **Branch transfer:** dispatch (`in_transit`), receiving branch confirm (`in_stock` at dest)। Reuse stock transfer challan + unit rows। Money inter-branch আন্দোলন আলাদা (যদি cost transfer লাগে)।
- **Status:** sales return `returned`, supplier return `returned_out`, transfer dispatch `in_transit`। Exchange পুরোনো unit return ও নতুন unit sale দিয়ে track করুন।
- **Reversal:** মূল voucher reference ও unit history রাখুন। §৩.১-এর নিয়ম প্রয়োগ করুন।
- **ভূমিকা:** Salesperson (return request), Inventory (restock), Accountant (refund), Branch Manager (approve)।

### ২.৮ Accessories, Spare Parts, Warranty ও Servicing

- **Accessories/Spare parts:** quantity-based stock — **reuse বিদ্যমান product/stock/invoice** (বাইকের invoice-এ একসঙ্গে বিক্রি)। Phase 1-এ থাকবে।
- **Warranty history:** delivery-তে unit-এ `warranty_start`; warranty claims record।
- **Free-service schedule + Job card:** servicing module।
- **Phase সিদ্ধান্ত:** Warranty history, claims ও service/job card Phase 3।

---

## ৩. Accounting ও Inventory Design

### ৩.১ Posting Matrix

| # | Transaction | Stock effect | Voucher / Ledger effect | Posting trigger | Reversal |
|---|---|---|---|---|---|
| 1 | Purchase intake (credit) | +qty, unit rows `in_stock` | Dr Inventory · Cr Supplier payable (`9-`) | invoice save (server) | অনুমোদিত posting reversal + unit reversal |
| 2 | Purchase paid | +qty | Dr Inventory · Cr Cash/Bank (`4-`) | invoice save | অনুমোদিত posting reversal |
| 3 | Freight/landed (per-unit allocate) | unit_cost ↑ | Dr Inventory (freight-in) · Cr Cash/Supplier | intake save | reverse journal |
| 4 | Purchase return | −qty, unit returned_out | Dr Supplier · Cr Inventory (`12-`) | return save | অনুমোদিত posting reversal |
| 5 | Booking advance receipt | unit `booked` (optional) | Dr Cash/Bank · Cr Customer (advance) (`1-`) | receipt save | refund voucher |
| 6 | Booking refund | unit release | Dr Customer · Cr Cash/Bank (`2-`) | cancel save | অনুমোদিত posting reversal |
| 7 | **Sales (cash)** | −qty (invoice or delivery), unit `invoiced` | Dr Cash · Cr Sales (`3-`) **+** Dr COGS · Cr Inventory | invoice save | return/cancel |
| 8 | **Sales (credit)** | −qty | Dr Customer · Cr Sales (`10-`) **+** Dr COGS · Cr Inventory | invoice save | অনুমোদিত posting reversal |
| 9 | **Sales with advance** | invoice বা delivery-তে একবার deduction | Dr Customer (পূর্ণ sale) · Cr Sales (পূর্ণ sale)। বাকি আদায়ে Dr Cash/Bank · Cr Customer (আদায় করা অংশ) | invoice ও collection posting | মূল posting ও advance allocation reverse |
| 10 | Delivery (deduct-on-delivery) | −qty at delivery, unit `delivered` | COGS journal এখানে (invoice-এ stock না ধরা হলে) | delivery save | delivery cancel |
| 11 | Installment collection | — | Dr Cash/Bank · Cr Customer (`1-`) | receive save | অনুমোদিত receipt reversal |
| 12 | Late fee | — | Dr Customer · Cr Late-fee income (`5-`) | fee run | reverse journal |
| 13 | Lender financing sale | −qty | Dr Customer (down) + Dr Lender receivable · Cr Sales | invoice save | finance void |
| 14 | Lender settlement | — | Dr Cash/Bank · Cr Lender receivable (`1-`) | settlement save | reverse |
| 15 | Registration govt fee | — | সংগ্রহে Dr Cash/Bank · Cr Govt fee payable। পরিশোধে Dr Govt fee payable · Cr Cash/Bank | পৃথক collection ও remittance | সংশ্লিষ্ট entry reverse |
| 16 | Registration service charge | — | Dr Customer/Cash · Cr Service income | fee save | reverse |
| 17 | Branch transfer out | −qty source, `in_transit` | Dr Inter-branch (in-transit) · Cr Inventory (source) | dispatch | cancel challan |
| 18 | Branch transfer in | +qty dest | Dr Inventory (dest) · Cr Inter-branch | receive confirm | reverse |
| 19 | Sales return / refund | +qty, unit `returned` | Dr Sales returns · Cr Customer/Cash (`13-`) + Dr Inventory · Cr COGS | return save | অনুমোদিত posting reversal |

> **Advance offset:** booking receipt-এর customer credit-এর বিপরীতে পূর্ণ invoice debit করুন। Booking-wise applied amount সংরক্ষণ করুন। Cash/Bank-এ শুধু নতুন আদায় post হবে।

> **Reversal rule:** approved voucher-এর edit lock মেনে সংশ্লিষ্ট backend flow-এর অনুমোদিত reversal ব্যবহার করুন। নির্বাচিত flow-তে GL, stock, COGS ও unit link একসঙ্গে reverse হয় কি না test database-এ যাচাই করুন।

> **Voucher prefix বাড়ানো:** showroom-নির্দিষ্ট কিছু নিজস্ব prefix চাইলে (যেমন booking receipt `33-`) backend-এ নতুন `acc_vr_type` + `VoucherPrintRegistry` case + `voucherEditNavigation` map। অন্যথায় বিদ্যমান prefix reuse করুন (সহজ, কম ঝুঁকি)।

### ৩.২ Specific Identification vs FIFO — পাশাপাশি

- **সমস্যা:** বিদ্যমান খরচ FIFO (server-side), কিন্তু বাইকের প্রতিটি unit-এর নিজস্ব actual cost (`unit_cost`)। unit বিক্রির COGS = **ঐ unit-এর `unit_cost`** (specific identification)।
- **প্রস্তাবিত পদ্ধতি:**
  1. Serialised unit-এর বিক্রয়ে COGS = `showroom_units.unit_cost` (server journal), FIFO layer নয়।
  2. Stock value নির্ধারণে inventory recognition দেখুন। `invoiced` unit invoice-এ deducted হলে valuation থেকে বাদ যাবে, delivery-তে deduction হলে delivery পর্যন্ত থাকবে। In-transit value কোম্পানির মোট valuation-এ একবার ধরুন। Physical custody আলাদাভাবে দেখান।
  3. **Reconciliation report:** showroom unit cost ও quantity-এর সঙ্গে stock movements এবং inventory GL মেলান। একই invoice-এ bike line specific identification ও accessories line FIFO অনুসরণ করবে।
  4. Unit cost edit হলে (audit + approval) inventory value সমন্বয় journal।
- **উদাহরণ:**
  - Purchase: `Dr Inventory ১,৫০,০০০ / Cr Supplier ১,৫০,০০০`; unit cost ১,৫০,০০০।
  - Sale cash: `Dr Cash ১,৮০,০০০ / Cr Sales ১,৮০,০০০`; `Dr COGS ১,৫০,০০০ / Cr Inventory ১,৫০,০০০`; gross profit ৩০,০০০।
  - Customer advance: booking Dr Cash ১০,০০০ / Cr Customer ১০,০০০। Invoice Dr Customer ১,৮০,০০০ / Cr Sales ১,৮০,০০০। বাকি আদায় Dr Cash ১,৭০,০০০ / Cr Customer ১,৭০,০০০।
- **Backend verification:** showroom bike line-এর quantity movement বজায় রেখে ওই line-এর FIFO costing বাদ দিন। Invoice বা delivery-তে stock deduction-এর সঙ্গেই specific COGS post করুন এবং reversal-এ সেই cost ব্যবহার করুন।

### ৩.৩ Concurrency, Failed Posting, Retry, Duplicate Voucher

- **Unit lock:** sale/booking transfer-এ `SELECT ... FOR UPDATE` unit row; unique chassis/engine index।
- **Double booking/sale:** `showroom_units.status` atomic check + DB transaction।
- **Idempotency:** `(company_id, branch_id, operation, idempotency_key)` unique রাখুন। Request hash ও result reference posting-এর transaction-এ লিখুন। একই key ও payload-এ আগের result ফেরত দিন। একই key-তে ভিন্ন payload হলে conflict দিন। নতুন key দিয়েও একই business event আবার post ঠেকাতে source state বা unique event reference যাচাই করুন।
- **Advance adjustment dedup:** booking ও unit lock করে `active` status, expiry ও linkage যাচাই করুন। Invoice, advance allocation এবং `converted` update একই transaction-এ হবে। `invoice_main_trx_id UNIQUE` এক invoice-এর এক booking linkage নিশ্চিত করবে।
- **Failed posting:** business record + voucher একই DB transaction-এ; ব্যর্থ হলে rollback (house convention)। Partial failure-এ retry-safe।
- **Voucher numbering:** বিদ্যমান numbering service ব্যবহার করুন। Retry-তে operation key এবং source state যাচাই করুন।

---

## ৪. UI, Permissions ও Reports

### ৪.১ Sidebar menu ও screen list

```
Bike Showroom  (menu group, branch module switch: showroom_module)
├─ Unit Stock           /showroom/units            — unit list, filters, status
├─ Purchase Intake      /showroom/purchase          — supplier + units
├─ Bookings             /showroom/bookings          — list / calendar / new
├─ Bike Sales           /showroom/sales             — per-unit invoice
├─ Delivery             /showroom/delivery
├─ Finance              /showroom/finance           — EMI + lender
├─ Registration         /showroom/registration
├─ Transfers            /showroom/transfers
├─ Reports              /showroom/reports
└─ Setup                /showroom/settings
```

### ৪.২ প্রধান screen — fields / filters / actions / status

| Screen | Fields | Filters | Actions | Status |
|---|---|---|---|---|
| **Unit Stock** | chassis, engine, model, variant, color, year, cost, branch, warehouse, status, booking/invoice link | chassis, engine, model, color, status, branch, date | view, edit(limited), intake, transfer, print label | in_stock/booked/invoiced/delivered/returned/returned_out/in_transit |
| **Purchase Intake** | supplier, invoice no/date, qty, line rate, charges; per-unit chassis/engine/color/cost | supplier, date, invoice | save, allocate cost, print | received |
| **Bookings** | customer, model/variant/color, unit(optional), advance, expiry, notes | customer mobile, model, status, date | new, receipt, convert-to-invoice, cancel/refund, print receipt | active/expired/cancelled/converted |
| **Bike Sales** | customer, payment mode, units[], accessories, discount, charges | invoice no, customer mobile, chassis, model, date | save, print invoice, receive | paid/partial/credit |
| **Delivery** | invoice no, units[], challan no, vehicle, driver, receiver | invoice no, chassis, status | save, print challan, cancel | pending/partial/complete |
| **Finance** | mode(in-house/lender), down payment, plan, schedule, lender ref | customer, status, due date | receive EMI, early settle, lender settle | pending/approved/settled/overdue |
| **Registration** | unit, BRTA app/reg no, govt fee, service charge, docs checklist, handover | chassis, model, status | save, upload doc, handover | pending/docs_due/submitted/registered/handed_over |
| **Transfers** | from/to branch, units[], challan, driver | branch, status, date | dispatch, receive, print | issued/in_transit/partial/received |

- **Global search** প্রয়োজন: Engine/Chassis No, Model, Customer mobile, Invoice No — `globalSearchItems.ts` + backend search endpoint।

### ৪.৩ Role / Permission Matrix

অন্তত: **Salesperson, Cashier, Inventory Staff, Accountant, Branch Manager, Admin**।

| Permission key | Salesperson | Cashier | Inventory | Accountant | Branch Mgr | Admin |
|---|:--:|:--:|:--:|:--:|:--:|:--:|
| `showroom.unit.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `showroom.purchase.create` | – | – | ✓ | – | ✓ | ✓ |
| `showroom.unit.cost.view` | – | – | ✓ | ✓ | ✓ | ✓ |
| `showroom.booking.create` | ✓ | – | – | – | ✓ | ✓ |
| `showroom.booking.receipt` | – | ✓ | – | – | ✓ | ✓ |
| `showroom.booking.cancel` | – | – | – | – | ✓ | ✓ |
| `showroom.sale.create` | ✓ | – | – | – | ✓ | ✓ |
| `showroom.discount.override` | – | – | – | – | ✓ | ✓ |
| `showroom.delivery.create` | – | – | ✓ | – | ✓ | ✓ |
| `showroom.finance.manage` | ✓ | – | – | ✓ | ✓ | ✓ |
| `showroom.finance.settle` | – | – | – | ✓ | ✓ | ✓ |
| `showroom.registration.manage` | ✓ | – | – | – | ✓ | ✓ |
| `showroom.document.view` | – | – | – | – | ✓ | ✓ |
| `showroom.refund.approve` | – | – | – | – | ✓ | ✓ |
| `showroom.profit.view` | – | – | – | ✓ | ✓ | ✓ |
| `showroom.transfer.create` | – | – | ✓ | – | ✓ | ✓ |
| `showroom.transfer.receive` | – | – | ✓ | – | ✓ | ✓ |
| `showroom.settings` | – | – | – | – | – | ✓ |
| `showroom.report.view` | – | ✓ | ✓ | ✓ | ✓ | ✓ |

- **Frontend:** `hasPermission(settings.data.permissions,'key')` — menu (`menuPermissions.ts`), route (`RequirePermission`), action button।
- **Backend:** একই key middleware/`CompanyRoleScope`-এ authorize — শুধু frontend লুকানো যথেষ্ট নয়।
- **আলাদা:** discount override, refund, cancellation, cost/profit view, document access, branch transfer — সব স্বতন্ত্র key।

### ৪.৪ Reports

| Report | বিষয়বস্তু |
|---|---|
| Unit-wise stock | status-wise unit list (chassis/engine/color/cost) |
| Stock aging | intake date থেকে কত দিন stock-এ |
| Reserved stock | booking-কৃত unit |
| In-transit stock | branch transfer চলমান |
| Sold but undelivered | invoiced, delivery pending |
| Model/branch-wise sales | quantity + value |
| Bike-wise gross profit | unit cost vs sale (profit view permission) |
| Customer due | receivable |
| EMI overdue | in-house schedule overdue |
| Financier settlement | lender-wise settle/outstanding |
| BRTA pending register | registration pending/docs due |

### ৪.৫ Print requirements

- **Invoice** — বিদ্যমান designer ব্যবহার: নতুন `DocType` (`bike_sales_invoice`) `printTemplate.ts`-এ (DocType + catalogue + default + sampleDocument), API `PrintTemplateController::DOC_TYPES`-এ যোগ। field: chassis/engine/color/year/cost-ছাড়া, accessories লাইন।
- **Booking Receipt** — advance amount, unit/model, expiry, refund policy।
- **Delivery Challan** — unit-এর chassis/engine, receiver, driver, custody (designer বা bespoke `DeliveryPrint`-style)।
- **Money Receipt** — installment/advance/refund।

---

## ৫. Implementation Roadmap

### ৫.১ MVP vs পরবর্তী phase, dependency ও ক্রম

| Phase | Scope | Dependency |
|---|---|---|
| **Phase 0** | Unit data model + Unit Stock screen + import | Product master |
| **Phase 1 (MVP)** | Purchase intake → Booking, advance, expiry ও approved refund → Bike sales → Pre-delivery cancellation → Delivery → Basic registration → Stock/sales/profit/registration reports | Phase 0 এবং যাচাইকৃত posting contracts |
| **Phase 2** | In-house EMI, late fee, lender finance, sales return/exchange ও unit branch transfer | Phase 1 |
| **Phase 3** | Warranty history, free-service schedule, job card/service module, accessories analytics | Phase 2 |
| **Phase 4** | BRTA integration (যদি সিদ্ধান্ত হয়), mobile app API | Phase 3 |

**ক্রম:** Unit model → Stock → Purchase intake → Booking → Sales → Delivery → Registration → Finance → Returns/Transfer → Warranty/Service।

### ৫.২ Proposed Tables (backend work; backend repo-তে যাচাই করতে হবে)

Branch-scoped মূল record-এ `company_id`, `branch_id` ও timestamps রাখুন। Child record parent FK দিয়ে scope পাবে। API-তে parent tenant/branch access যাচাই করুন।

**`showroom_model_specs`** (1:1 with `product_items`)
`id, product_id (FK), cc, model_year, fuel_type, transmission, seats, available_colors(json), created_by, updated_by`

**`showroom_units`** (মূল)
`id, company_id, branch_id, product_id(FK), brand_id, warehouse_id(godown), chassis_no, engine_no, color, model_year, unit_cost DECIMAL(18,4), status ENUM(in_stock,booked,invoiced,delivered,returned,returned_out,in_transit), purchase_main_trx_id, purchase_detail_id, inventory_issue_ref, cogs_posting_ref, booking_id, sales_main_trx_id, sales_detail_id, delivery_id, registration_id, warranty_start_date, notes, created_by, updated_by, timestamps`
- **UNIQUE (company_id, chassis_no)**, **UNIQUE (company_id, engine_no)**
- INDEX (branch_id, status), (product_id, status), (booking_id), (sales_main_trx_id)

**`showroom_unit_status_history`**
`id, unit_id(FK), from_status, to_status, ref_type, ref_id, user_id, note, created_at`
- INDEX (unit_id, created_at)

**`showroom_bookings`**
`id, company_id, branch_id, booking_no, customer_coa4_id, product_id, unit_id(NULL), expected_price, advance_amount, status ENUM(active,expired,cancelled,converted), expires_at, invoice_main_trx_id NULL (UNIQUE), notes, created_by, timestamps`

**`showroom_booking_receipts`**
`id, booking_id(FK), main_trx_id, amount, payment_mode, idempotency_key, created_by, created_at`
- UNIQUE (booking_id, main_trx_id)। Request dedup §৩.৩ অনুযায়ী।

**`showroom_booking_adjustments`** — `id, booking_id(FK), kind(refund|advance_applied|advance_released), amount, main_trx_id, reverses_adjustment_id, created_by, created_at`।

**`showroom_posting_requests`** — `company_id, branch_id, operation, idempotency_key, request_hash, result_reference, created_at`। UNIQUE `(company_id, branch_id, operation, idempotency_key)`।

**`showroom_registrations`**
`id, unit_id(FK UNIQUE), status ENUM(pending,docs_due,submitted,registered,handed_over), brta_app_no, reg_no, govt_fee, service_charge, submitted_at, registered_at, handover_at, notes, timestamps`

**`showroom_registration_documents`**
`id, registration_id(FK), doc_type, status ENUM(required,received,verified), file_path, uploaded_by, uploaded_at`

**`showroom_finance_settings`** (branch meta বা টেবিল)
`branch_id, profit_rate, late_fee_type(flat|percent), late_fee_value, grace_days, default_down_payment_percent`

**`showroom_emi_plans`** / schedule → reuse `installment` table (scope='showroom'); `showroom_loan_meta` (main_trx_id, mode[in_house|lender], plan_id, lender_id)

**`showroom_lenders`** + **`showroom_lender_settlements`**
`id, lender_coa4_id, name, ...` ; settlement: `id, loan/main_trx_id, amount, main_trx_id(receipt), idempotency_key, settled_at`

**`showroom_service_jobs`**, **`showroom_warranty_claims`** (Phase 3) — পরে।

### ৫.৩ Proposed API endpoints (`/api/showroom/...`)

```
GET    /showroom/units                         list (filters: branch,status,model,chassis,engine)
GET    /showroom/units/{id}                    detail + history
POST   /showroom/units/import                  পুরোনো stock import
POST   /showroom/purchase/intake               units attach to purchase (+cost allocate)
GET    /showroom/purchase/intake/{id}
POST   /showroom/bookings                      create
POST   /showroom/bookings/{id}/receipt         advance receipt (1-)
POST   /showroom/bookings/{id}/cancel          cancel + optional approved refund
POST   /showroom/bookings/{id}/refund          approved refund of remaining advance
POST   /showroom/bookings/{id}/convert         → invoice linkage (advance offset)
GET    /showroom/bookings                     list
POST   /showroom/sales                         bike invoice (reuse posting; units bind)
GET    /showroom/sales/{id}
POST   /showroom/sales/{id}/cancel             approved pre-delivery cancellation
POST   /showroom/delivery                      confirm units (reuse delivery)
POST   /showroom/finance/plan                  in-house EMI create
POST   /showroom/finance/emi/receive           EMI collection (1-)
POST   /showroom/finance/lender/settle         lender settlement
GET    /showroom/registration                  list pending
POST   /showroom/registration/{id}             update tracking status
POST   /showroom/registration/{id}/fee-receipts  collection posting
POST   /showroom/registration/{id}/remittances  govt fee payment posting
POST   /showroom/registration/{id}/document
POST   /showroom/transfers                     dispatch (units → in_transit)
POST   /showroom/transfers/{id}/receive        receive confirm
GET    /showroom/reports/{stock|aging|reserved|in_transit|undelivered|sales|profit|due|emi_overdue|lender|brta_pending}
GET    /showroom/settings  /  POST /showroom/settings
```

### ৫.৪ Proposed React pages/components + reuse

- নতুন ডিরেক্টরি: `src/components/modules/showroom/` (hotel-এর মতো sub-dir: `units/`, `purchase/`, `bookings/`, `sales/`, `delivery/`, `finance/`, `registration/`, `transfers/`, `reports/`, `settings/`, `types.ts`, `showroomSlice.tsx`)।
- **Reuse:** `Table`, `Pagination`, `InputElement`, `DdlMultiline` (party), `ProductDropdown`, `WarehouseDropdown`, `BranchDropdown`, `ConfirmModal`, `StockShortageModal`, `toast`, `hasPermission`, `HelmetTitle`, `useCtrlS`, `useReactToPrint`/`useSavedPaper`, print-designer.
- **Slice:** house-style Redux-thunk `showroomSlice.tsx`; `{params}` GET; refusal = HTTP 200 `success:false` reading।
- Route/permission wiring §১.৯ অনুযায়ী।

### ৫.৫ Compatibility ও Migration strategy

- **Branch switch:** `branchModules.ts`-এ `showroom_module` (default **off**) এবং `AddBranch.tsx` setup। Laravel `BranchController`-এর module meta allowlist ও create/update, `SettingsController`-এর branch response এবং showroom API authorization-এ switch যোগ করুন। Server-এ module flag, permission ও tenant/branch access যাচাই করুন।
- **Existing data:** product master-এ নতুন Category “Motorcycle” (বাংলা “মোটরসাইকেল”); model → product; brand reuse। কোনো পুরোনো stock থাকলে import template।
- **Inventory compatibility:** mixed invoice-এ line অনুযায়ী cost method বেছে নিন। Rollout-এর আগে quantity ledger ও inventory GL-এর সঙ্গে unit valuation reconcile করুন।
- **Additive migration:** showroom tables, FK ও index যোগ করুন। Existing invoice, delivery, transfer বা installment schema-তে প্রয়োজনীয় সংযোজন backend contract যাচাই করে migration তালিকায় লিখুন।
- **Backward compat:** যেসব branch-এ switch off, সেখানে কোনো UI/behaviour পরিবর্তন নেই।

### ৫.৬ Privacy, Audit Trail ও Approval rules

- **Document privacy:** `showroom.document.view` permission; file private storage (public নয়); access log; retention policy। PII encryption-at-rest যাচাই।
- **Audit trail:** unit status পরিবর্তন (`status_history`), cost edit, discount override, refund, invoice cancellation, registration handover — user+time+old/new।
- **Approval rules (Approval Center pattern):**
  - Discount > threshold → `showroom.discount.override` + manager/অ্যাপ্রুভাল।
  - Refund/cancellation → `showroom.refund.approve`।
  - Pre-delivery invoice cancellation ও cost correction-এ manager approval এবং voucher lock যাচাই করুন। Delivery-পরবর্তী correction Phase 2 return flow দিয়ে হবে।
  - Approved voucher-এর edit lock মানুন। অনুমোদিত reversal-এ source reference ও audit history রাখুন।

### ৫.৭ পূর্ণ উদাহরণ (end-to-end)

| ধাপ | কাজ | Unit status | Stock | Ledger |
|---|---|---|---|---|
| 1 | Supplier থেকে purchase (credit), unit intake (chassis A, cost ১,৫০,০০০) | `in_stock` | +1 bike, value ১,৫০,০০০ | Dr Inventory ১.৫L · Cr Supplier ১.৫L (`9-`) |
| 2 | Freight ৫,০০০ allocate → unit_cost ১,৫৫,০০০ | `in_stock` | value ১,৫৫,০০০ | Dr Inventory ৫,০০০ · Cr Cash/Supplier |
| 3 | Booking: advance ১০,০০০; unit A reserve | `booked` | reserved | Dr Cash ১০,০০০ · Cr Customer ১০,০০০ (`1-`) |
| 4 | Invoice ১,৮০,০০০, বাকি ১,৭০,০০০ আদায় | `invoiced` | invoice-এ −১, অথবা delivery পর্যন্ত inventory-তে | Dr Customer ১,৮০,০০০ · Cr Sales ১,৮০,০০০। Dr Cash ১,৭০,০০০ · Cr Customer ১,৭০,০০০। Deduction event-এ Dr COGS ১,৫৫,০০০ · Cr Inventory ১,৫৫,০০০ |
| 5 | Delivery confirm | `delivered` | customer custody। Delivery deduction হলে এখানে −১ | Delivery deduction হলে এখানেই একবার COGS post হবে |
| 6 | Registration: govt fee ৩,০০০ + service fee ৫০০ | `delivered` (registration `registered`) | — | সংগ্রহে Dr Cash ৩,৫০০ · Cr Govt fee payable ৩,০০০ · Cr Service income ৫০০। পরিশোধে Dr Govt fee payable ৩,০০০ · Cr Cash ৩,০০০ |
| 7 | Phase 2-এর বিকল্প sale flow-তে settlement | `delivered` | — | EMI: Dr Cash · Cr Customer। Lender: Dr Cash · Cr Lender receivable |

### ৫.৮ Acceptance Criteria ও Test Scenarios

**Acceptance:**
1. প্রতিটি unit chassis/engine unique; duplicate reject।
2. Booking advance একবারই cash হিসেবে post হয়; invoice-এ offset, দ্বিতীয় cash নয়।
3. Invoiced-এর আগে unit available/booking ছাড়া বিক্রি হবে না।
4. COGS = unit_cost (specific identification), FIFO দ্বিগুণ নয়।
5. Switch off branch-এ কোনো UI পরিবর্তন নেই; permission ছাড়া কোনো action চলে না (frontend+backend)।
6. সব report সঠিক status reflect করে।

**বিশেষ Test:**
- **একই বাইক দুই branch থেকে একসঙ্গে বিক্রি:** এক branch sale → unit lock/status `invoiced`; অন্য branch-এ একই unit sale attempt → reject (row lock + unique + status)।
- **Concurrent conversion ও retry:** একই booking থেকে ভিন্ন invoice তৈরির দুটি request-এর একটি সফল হবে। একই key ও payload-এ একই invoice ফেরত আসবে। Receipt ও refund-এও একই পরীক্ষা করুন।
- **Cancellation ও rollback:** Pre-delivery cancellation-এর পর voucher balance, stock, COGS, unit ও advance state মিলবে। Delivered invoice MVP-তে cancel হবে না। Purchase, conversion ও delivery-এর মাঝখানে failure ঘটিয়ে rollback ও retry যাচাই করুন।
- **End-to-end:** Purchase → booking receipt → invoice → delivery চালিয়ে voucher legs, customer balance, stock quantity, COGS ও unit history মিলিয়ে দেখুন। Invoice deduction ও delivery deduction উভয় mode-এ mixed accessory invoice চালান।
- **Opening ও expiry:** Posted stock attach করলে নতুন opening posting হবে না। নতুন opening একবার post হবে। Expired booking unit release করবে এবং অবশিষ্ট advance দেখাবে।
- **Partial installment:** EMI partial payment → `paid_amount/due_amount` সঠিক; status `partial`; overdue report update।
- **Cost edit:** unit sold-এর পর cost edit block; in-stock cost edit → audit + inventory value adjustment।

### ৫.৯ যেসব ব্যবসায়িক সিদ্ধান্ত শোরুম মালিকের সঙ্গে নিশ্চিত করতে হবে

1. Discount override threshold ও অনুমোদনকারী কে।
2. Booking advance %, expiry মেয়াদ, cancel/refund নীতি (কত ফেরত)।
3. নিজস্ব কিস্তি না third-party lender, নাকি দুটোই; সুদ/মুনাফা ও late fee-এর হার।
4. Registration-এ সরকারি ফি কে আদায় করে (showroom না customer), service charge হার।
5. Exchange/replacement নীতি (কত দিনের মধ্যে, registration-এর পরে অনুমোদন)।
6. Warranty শুরু কখন (invoice নাকি delivery/registration)।
7. Accessories/spare parts একই invoice-এ নাকি আলাদা সেলে।
8. Unit cost valuation specific-identification মেনে নেওয়া (FIFO-এর সঙ্গে reconcile)।
9. পুরোনো stock-এর opening balance ও cost কীভাবে আনবে।
10. BRTA integration দরকার কিনা, নাকি manual tracking।

---

## পরিশিষ্ট: সংশ্লিষ্ট ফাইল (frontend) যেগুলো বদলাবে/নতুন হবে

**নতুন:** `src/components/modules/showroom/**` (সম্পূর্ণ module), `src/locales/{en,bn}/showroom.json`, `public/help/showroom.json`।
**সম্পাদনা:** `services/appRoutes.tsx`, `services/apiRoutes.tsx`, `services/tabGroups.ts`, `App.tsx`, `Sidebar/index.tsx` (৪ জায়গা), `Sidebar/menuPermissions.ts`, `Sidebar/menuRoutes.ts`, `modules/branch/branchModules.ts`, `modules/branch/AddBranch.tsx`, `Header/globalSearchItems.ts`, `public/help/index.json`, `src/components/help/helpTopicForPath.ts`, `docs/help-coverage.md`, `utils/print-designer/printTemplate.ts`।

**Backend (cashbook_api — আলাদা Laravel repo):** নতুন migrations + models (`ShowroomUnit`, `ShowroomBooking`, `ShowroomRegistration`, `ShowroomFinance`, `ShowroomLenderSettlement`), `ShowroomController` + report controllers, routes (`routes/api.php`), permissions seed, `VoucherPrintRegistry`/`printTemplate` DocType, COGS specific-identification hook।
