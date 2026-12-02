# বাংলাদেশি আমদানিকারক প্রতিষ্ঠানের জন্য সফটওয়্যার: বাস্তবায়ন পরিকল্পনা

> এটি একটি পরিকল্পনা নথি। এখানে কোনো কোড লেখা, ফিচার তৈরি বা পরিবর্তন করা হয়নি। উদ্দেশ্য: বিদ্যমান CashBookBD/CashBook ERP কোডের সঙ্গে মিল রেখে একটি পূর্ণ আমদানি (Trade Import) মডিউলের ডিজাইন, কাজের ধাপ, ডেটা কাঠামো, হিসাব পোস্টিং নীতি ও যাচাইয়ের শর্ত নির্ধারণ করা।
>
> ডকুমেন্টের ভাষা বাংলা; LC, HS Code, Bill of Entry, Proforma Invoice, Landed Cost, API, table/field-এর মতো প্রচলিত পরিভাষা ও শনাক্তকারী প্রয়োজনে ইংরেজি মূল রূপে রাখা হয়েছে।

> **অবস্থা (হালনাগাদ: ০২ ডিসেম্বর ২০২৬)।** React ওয়েব অ্যাপ আর Laravel API-তে Import Management System **তৈরি হয়েছে** (Phase ১–৫: ফাইল, শিপমেন্ট, কাগজ, খরচ, Post, পেমেন্ট, রিপোর্ট)। কী তৈরি হলো আর কোন সিদ্ধান্ত চূড়ান্ত, তা আছে [বিল্ড প্লানের §০](2026-12-01-import-module-build-plan.md)-এ; ব্যবহারকারীর নির্দেশিকা [আমদানি হাতবই](Amdani-Hatboi_Import-Hand-Note.docx)। **অ্যান্ড্রয়েড অ্যাপে এখনো কিছু করা হয়নি** (Phase ৬); নিচের Kotlin অংশ শুধু সেই ভবিষ্যৎ কাজের পরিকল্পনা।
>
> **কোন রিপোর জন্য:** নিচের Kotlin ফাইল-পথ ও প্যাকেজ-নামগুলো **অ্যান্ড্রয়েড অ্যাপ** (আলাদা `mobileapp` রিপো) ও **Laravel API**-র জন্য। React রিপোতে নথিটি রাখা আছে আগের পরিকল্পনা হিসেবে।
>
> **React ওয়েব অ্যাপের ডিজাইন আলাদা:** [2026-11-14-foreign-import-module-design.md](../ImportManagment/specs/2026-11-14-foreign-import-module-design.md)। React বাস্তবায়নে নিচের যেসব সিদ্ধান্ত বদলেছে, সেগুলোতে ওই নথিই চূড়ান্ত:
>
> | বিষয় | এই নথি (অ্যান্ড্রয়েড) | React ডিজাইন (নতুন) |
> |---|---|---|
> | স্টক পোস্টিং | আলাদা GRN/`import_receipt` → inventory movement | বিদ্যমান purchase voucher + `import_file_id`; স্টক লেজার দুই ভাগ হয় না |
> | ডেটা মডেল | ১৭+ টেবিল (`import_po`, `import_lc`, `import_shipment`, …) | ৬ টেবিল (`import_files`, `import_file_items`, `import_file_shipments`, `import_file_shipment_items`, `import_costs`, `import_file_events`) |
> | স্ট্যাটাস | ১৪ ধাপ (DRAFT → … → CLOSED) | ৭ ধাপ (`draft → lc_open → shipped → arrived → cleared → posted → closed`) |
> | স্ক্রিন | ১০টি | ৪টি (File List, File, Register, Landed Cost Sheet) |
> | খরচ বরাদ্দ | প্রতি খরচে value/qty/weight | একই তিন ভিত্তি, ডিফল্ট value |
>
> দুই নথিতেই অপরিবর্তিত: কোটেশন → PI → LC → শিপমেন্ট → ক্লিয়ারিং → GRN/Post → Landed Cost → ফাইল বন্ধ; provisional → final variance; পোস্টিং সার্ভার-সাইড ও idempotent; বাংলাদেশ-নির্দিষ্ট হার কর্তৃপক্ষের উৎস থেকে যাচাই।
>
> **কাজের ক্রম ও ফাইল-তালিকা:** [2026-12-01-import-module-build-plan.md](2026-12-01-import-module-build-plan.md)

---

## ১. ব্যবসার পরিধি ও বিদ্যমান সিস্টেম পর্যালোচনা

### ১.১ লক্ষ্য ব্যবহারকারী ও পরিধি

একাধিক বিদেশি সরবরাহকারী, একাধিক ব্যাংক, একাধিক মুদ্রা (USD, EUR, CNY ইত্যাদি), একাধিক চালান/শিপমেন্ট, C&F এজেন্ট, একাধিক শাখা ও গুদাম নিয়ে কাজ করা বাংলাদেশি আমদানিকারক প্রতিষ্ঠানকে লক্ষ্য ধরা হয়েছে।

পরিধিতে থাকবে:

- বিদেশি সরবরাহকারীর কোটেশন → Proforma Invoice → Purchase Order → LC/TT → Shipment → কাস্টমস ক্লিয়ারেন্স → পণ্য গ্রহণ → Landed Cost → হিসাব বন্ধ — এই সম্পূর্ণ চেইন।
- এক Purchase Order-এর একাধিক শিপমেন্ট, এক শিপমেন্টে একাধিক Purchase Order, একাধিক দফায় পণ্য গ্রহণ, LC সংশোধন (amendment), এবং পণ্য পাওয়ার পরে খরচের বিল আসা।
- বিদেশি মুদ্রার চালান, স্থানীয় মুদ্রায় হিসাব, আংশিক পেমেন্ট ও বিনিময় হারজনিত পার্থক্য।
- শাখা ও গুদামভিত্তিক স্টক এবং অনুমতি (permission) ভিত্তিক অ্যাক্সেস।

### ১.২ বিদ্যমান কোড পর্যালোচনা (CashBookBD Android + Laravel API)

প্রথমে একটি গুরুত্বপূর্ণ স্পষ্টীকরণ: বর্তমান কোডে `app/src/main/java/com/example/cashbookbd/ui/imports/` প্যাকেজে থাকা `OpeningImportScreen.kt` ও `TradingImportScreen.kt` **Excel স্প্রেডশিট ইমপোর্ট** (প্রোডাক্ট ওপেনিং, কাস্টমার ওপেনিং, trading purchase/sales invoice) — এগুলো Trade Import/LC নয়। কাজেই LC, Shipment, Customs, Landed Cost-এর জন্য **নাম-সংঘাত এড়াতে নতুন প্যাকেজ** (প্রস্তাব: `ui/importtrade/`, রিপোজিটরি `data/repository/ImportRepository.kt`) ব্যবহার করতে হবে।

নিচে কোন অংশ পুনর্ব্যবহার হবে, কোথায় সম্প্রসারণ লাগবে এবং কী নতুন করে বানাতে হবে তা ফাইল উদাহরণসহ দেওয়া হলো।

#### (ক) Accounts / Transaction — পুনর্ব্যবহারযোগ্য

| ফাইল | ভূমিকা | সিদ্ধান্ত |
|---|---|---|
| `data/repository/TransactionRepository.kt` | cash/bank/journal voucher-এর body তৈরি ও submit | পুনর্ব্যবহার — LC/TT পেমেন্ট ও ডিউটি পরিশোধের ব্যাংক ভাউচার এখানেই submit হবে |
| `ui/transaction/CashVoucherScreen.kt` (`CashVoucherForms`, `CashVoucherViewModel`) | multi-line cash/bank voucher | পুনর্ব্যবহার — ব্যাংক পেমেন্ট, শুল্ক পরিশোধ |
| `transaction/TransactionForms.kt` (`TxnKind`, `TxnFormSpec`) | ভাউচার টাইপ রেজিস্ট্রি | সম্প্রসারণ — প্রয়োজনে `IMPORT_CLEARING` ধরন যোগ |
| `ui/reports/LedgerScreen.kt`, `data/repository/LedgerRepository.kt` | লেজার ট্রেইল | পুনর্ব্যবহার — import clearing/সাপ্লায়ার লেজার দেখা |
| `ui/reports/TradeLedgerScreen.kt` | Purchase/Sales লেজার | পুনর্ব্যবহার |

নোট: অ্যাপে client-side double-entry engine নেই — প্রতিটি ডেবিট/ক্রেডিট সার্ভারে তৈরি হয়। তাই Landed Cost ও Import ভাউচারের পোস্টিং **সার্ভার-সাইডে** (Laravel API) করতে হবে, অ্যাপ শুধু body পাঠাবে।

#### (খ) Purchase / Orders — সম্প্রসারণযোগ্য

| ফাইল | ভূমিকা | সিদ্ধান্ত |
|---|---|---|
| `ui/orders/AddOrderScreen.kt`, `data/repository/OrderRepository.kt` | Purchase/Sales/Stock order তৈরি | **সম্প্রসারণ** — বিদেশি সরবরাহকারী, মুদ্রা, Incoterm, partial shipment ফিল্ড যোগ (বা আলাদা foreign PO) |
| `invoice/InvoiceForms.kt`, `data/repository/InvoiceRepository.kt` | Purchase invoice entry | **সম্প্রসারণ/নতুন** — Import invoice আলাদা এনটিটি হিসেবে; স্থানীয় purchase আলাদা রাখা ভালো |
| `ui/purchaseadvance/PurchaseAdvanceScreen.kt`, `data/repository/PurchaseAdvanceRepository.kt` | Advance for purchase | **পুনর্ব্যবহার ধারণা** — LC advance/মার্জিন এখানকার pattern অনুসরণ করে নতুন `import_payment` মডেল |

#### (গ) Supplier / Party — সম্প্রসারণযোগ্য

| ফাইল | ভূমিকা | সিদ্ধান্ত |
|---|---|---|
| `customer/CustomerMenu.kt`, `ui/customer/AddCustomerScreen.kt` | Customer & Supplier (party type 2 = Supplier) | **সম্প্রসারণ** — foreign supplier ফ্ল্যাগ, দেশ, ডিফল্ট মুদ্রা, পেমেন্ট টার্ম |
| `data/repository/CustomerRepository.kt` | `contact/store`, party type 1–4 | সম্প্রসারণ — `country`, `currency_id`, `is_foreign` ফিল্ড |

#### (ঘ) Inventory / Warehouse — পুনর্ব্যবহারযোগ্য

| ফাইল | ভূমিকা | সিদ্ধান্ত |
|---|---|---|
| `ui/inventory/InventoryMovementScreen.kt`, `data/repository/InventoryMovementRepository.kt` | Branch issue/receive/material issue, stock, branch list | **পুনর্ব্যবহার** — GRN (goods receipt)-এর স্টক মুভমেন্ট এই ইঞ্জিন দিয়েই হবে |
| `ui/stockslip/StockSlipScreen.kt`, `ui/stockslip/StockSlipKind.kt` | Stock in/out slip | পুনর্ব্যবহার — shortage/damage রেকর্ড |
| `ui/products/AddProductScreen.kt`, `EditProductScreen.kt`, `data/repository/ProductRepository.kt` | Product master | **সম্প্রসারণ** — `hs_code`, `country_of_origin`, `weight`, `volume` ফিল্ড |
| `ui/branch/AddBranchScreen.kt`, `BranchRepository.kt` | Branch master | পুনর্ব্যবহার |

নোট: বর্তমানে আলাদা **warehouse/godown master নেই** — গুদাম শুধু selector অপশন হিসেবে আছে। একাধিক গুদাম দরকার হলে নতুন `warehouse` master টেবিল/স্ক্রিন লাগবে (সিদ্ধান্ত প্রয়োজন, §৫)।

#### (ঙ) Bank — পুনর্ব্যবহারযোগ্য

| ফাইল | ভূমিকা | সিদ্ধান্ত |
|---|---|---|
| `ui/reports/BankBookScreen.kt`, `CashBankBookScreen.kt` | ব্যাংক বই | পুনর্ব্যবহার — LC পেমেন্ট ব্যাংক নোটে দেখাবে |
| `data/repository/CashBankBookRepository.kt` | two-column ব্যাংক বই | পুনর্ব্যবহার |
| ব্যাংক অ্যাকাউন্ট = COA l3/l4 (`TransactionRepository.fetchBankAccounts()` → `coal3/l4-list/2`) | ব্যাংক সার্ভিস | পুনর্ব্যবহার |

নোট: আলাদা bank master CRUD নেই; ব্যাংক অ্যাকাউন্ট বর্তমানে Chart of Accounts-এর অধীনে। LC-ব্যাংক লিংক করতে এই COA ক্রমই ব্যবহার হবে।

#### (চ) Reports — পুনর্ব্যবহারযোগ্য ইঞ্জিন

| ফাইল | ভূমিকা | সিদ্ধান্ত |
|---|---|---|
| `report/ReportConfig.kt` (`ReportMenu.all`), `report/ReportEndpoints.kt` | declarative report engine | **পুনর্ব্যবহার** — নতুন import রিপোর্ট এখানে যোগ |
| `ui/reports/GenericReportScreen.kt` | generic table+running balance | পুনর্ব্যবহার — বেশিরভাগ নতুন রিপোর্ট generic-ভাবেই হবে |
| `ui/reports/DueListScreen.kt`, `BankBookScreen.kt`, `TradeLedgerScreen.kt` | native রিপোর্ট pattern | পুনর্ব্যবহার |

#### (ছ) Multi-Branch ও Permissions — পুনর্ব্যবহারযোগ্য

| ফাইল | ভূমিকা | সিদ্ধান্ত |
|---|---|---|
| `session/Settings.kt`, `session/SessionManager.kt` | branchId, branchTypesId, ফিচার ফ্ল্যাগ | পুনর্ব্যবহার |
| `navigation/ParityGraph.kt` (`SWITCH_BRANCH`) | শাখা পরিবর্তন | পুনর্ব্যবহার |
| `session/Permissions.kt`, `session/MenuPermissions.kt` | permission হেল্পার | সম্প্রসারণ — নতুন menu key + permission |
| `ui/roles/RolePermissionScreen.kt`, `data/repository/RoleRepository.kt` | role/permission অ্যাসাইন | পুনর্ব্যবহার — নতুন import permission গ্রুপ |
| `navigation/AppNavigation.kt` (`PermissionGate`) | route গেট | সম্প্রসারণ — নতুন route গুলোতে গেট |
| `di/ServiceLocator.kt` | DI provider | সম্প্রসারণ — `provideImportRepository(context)` |
| `data/remote/WebApi.kt`, `NetworkModule.kt` | HTTP/এনভেলপ | পুনর্ব্যবহার |

#### (জ) নতুন করে তৈরি করতে হবে (কোনো পুনর্ব্যবহারযোগ্য কোড নেই)

- **Import File** (আমদানি ফাইল) — মূল এনটিটি, status machine, লিংক।
- **Foreign Purchase Order / Proforma Invoice**।
- **LC ও Payment** (LC opening, amendment, TT, partial payment, exchange rate)।
- **Shipment** (BL/AWB, container, ETA, forwarder) ও Shipment↔PO many-to-many লিংক।
- **Documents** (Commercial Invoice, Packing List, BL/AWB, COO ইত্যাদি vault)।
- **Clearance / Bill of Entry / Duty-Tax**।
- **Goods Receipt (GRN) with partial receipt**।
- **Cost Allocation ও Landed Cost (provisional/final)**।
- **HS Code ও শুল্ক-করের কার্যকর-তারিখভিত্তিক (effective-dated) master টেবিল**।
- **Import রিপোর্ট** (register, LC/ব্যাংক বাকি, cost variance, product-wise landed cost, clearance pending)।

#### (ঝ) অনুমান ও ব্যবসার মালিকের সিদ্ধান্ত প্রয়োজন এমন বিষয়

- কোনো বিদ্যমান backend API-তে import endpoint নেই — backend সম্প্রসারণ করবে নাকি নতুন সার্ভিস? (প্রস্তাব: একই Laravel API-তে নতুন module)।
- গুদাম (warehouse) আলাদা master হবে কি না (বর্তমানে নেই)।
- খরচ বরাদ্দের ডিফল্ট ভিত্তি (§৩-এ আলোচিত)।
- VAT কে Landed Cost-এ ধরা হবে নাকি recoverable input হিসেবে আলাদা রাখা হবে।
- বিনিময় হার কোথা থেকে (LC নেগোশিয়েশন, Bangladesh Bank রেট, নাকি ম্যানুয়াল)।
- অনুমোদন (approval) প্রবাহ কত ধাপ।
- ASYCUDA/Bangladesh Bank-এর মতো বাহ্যিক ইন্টিগ্রেশন প্রাপ্য কিনা — যাচাইসাপেক্ষ।

---

## ২. আমদানির শুরু থেকে হিসাব বন্ধ পর্যন্ত কার্যপ্রবাহ

প্রতিটি ধাপে: দায়িত্বপ্রাপ্ত ব্যবহারকারী → ইনপুট → নথি → অনুমোদন → স্ট্যাটাস পরিবর্তন → পরবর্তী ধাপ। স্ট্যাটাসগুলো একটি Import File-এর জীবনচক্র (status machine)।

```
DRAFT → QUOTED → PO_ISSUED → LC_OPENED/TT_PAID → SHIPMENT_BOOKED →
IN_TRANSIT → ARRIVED → UNDER_CLEARANCE → CLEARED → PARTIALLY_RECEIVED →
RECEIVED → COST_ESTIMATED → COST_FINALIZED → CLOSED
```

### ধাপ ১ — কোটেশন, Proforma Invoice ও Purchase Order

- **দায়িত্ব:** Purchase/Import টিম।
- **ইনপুট:** সরবরাহকারীর কোটেশন (FOB/CIF/CFR), Proforma Invoice, পণ্য তালিকা, HS Code প্রাক-ধারণা।
- **নথি:** Quotation, Proforma Invoice।
- **অনুমোদন:** PO কনফার্ম (ম্যানেজার)।
- **স্ট্যাটাস:** `DRAFT → QUOTED → PO_ISSUED`।
- **পরবর্তী:** LC/TT খোলা।
- **রেকর্ড সংযোগ:** foreign PO → `import_po` + `import_po_line`; প্রতিটি line-এ product, qty, unit price (foreign currency), HS Code, weight/volume।

### ধাপ ২ — LC / TT বা অন্য পেমেন্ট পদ্ধতি

- **দায়িত্ব:** Accounts/Import, ব্যাংক লিয়াজোঁ।
- **ইনপুট:** LC টাইপ (Sight/Usance), LC ভ্যালু (মুদ্রা), বিনিময় হার, মার্জিন, ব্যাংক চার্জ, amendment (যদি লাগে)।
- **নথি:** LC application, LC copy, amendment, TT copy।
- **অনুমোদন:** LC opening অনুমোদন (Management)।
- **স্ট্যাটাস:** `PO_ISSUED → LC_OPENED` বা `TT_PAID`।
- **পরবর্তী:** শিপমেন্ট।
- **রেকর্ড সংযোগ:** `import_lc` (LC-wise) ও `import_payment` (প্রতিটি পেমেন্ট/অগ্রিম/আংশিক)। একাধিক পেমেন্ট একটি LC-এর অধীনে থাকতে পারে; excess/অগ্রিম আলাদা লাইনে।

### ধাপ ৩ — বাণিজ্যিক নথি (Commercial Invoice, Packing List, BL/AWB, COO)

- **দায়িত্ব:** Import ডকুমেন্টেশন টিম।
- **ইনপুট:** Commercial Invoice, Packing List, Bill of Lading / Air Waybill, Certificate of Origin, অন্যান্য (insurance, phytosanitary ইত্যাদি)।
- **নথি:** উপরের সব স্ক্যান কপি।
- **অনুমোদন:** ডকুমেন্ট ভেরিফিকেশন।
- **স্ট্যাটাস:** `SHIPMENT_BOOKED`।
- **রেকর্ড সংযোগ:** `import_shipment` (BL/AWB, vessel, container, ETA) + `import_document` (type-wise attachments)। Commercial Invoice লাইন থেকে actual invoice value ও weight নিশ্চিত হবে।

### ধাপ ৪ — শিপমেন্ট, ETA, আগমন, C&F, Bill of Entry, শুল্ক-করের ক্লিয়ারেন্স

- **দায়িত্ব:** C&F এজেন্ট, Import টিম, Accounts।
- **ইনপুট:** আগমনের তথ্য, C&F এজেন্ট, Bill of Entry নম্বর, assessed value, duty/tax।
- **নথি:** Bill of Entry, duty payment challan, C&F bill।
- **অনুমোদন:** clearance অনুমোদন (প্রয়োজনে)।
- **স্ট্যাটাস:** `IN_TRANSIT → ARRIVED → UNDER_CLEARANCE → CLEARED`।
- **পরবর্তী:** গুদামে গ্রহণ।
- **রেকর্ড সংযোগ:** `import_clearance` + `bill_of_entry` (BOE নম্বর, HS-wise assessed value, duty, VAT/AT, অন্যান্য charges)। শুল্ক পরিশোধ হলে `import_payment`/bank voucher-এ রেফারেন্স।

### ধাপ ৫ — গুদামে পণ্য গ্রহণ, পরিমাণ যাচাই, ঘাটতি/ক্ষতি

- **দায়িত্ব:** Warehouse টিম।
- **ইনপুট:** challan, received qty (একাধিক দফায় সম্ভব), damaged/short qty।
- **অনুমোদন:** GRN পোস্ট।
- **স্ট্যাটাস:** `CLEARED → PARTIALLY_RECEIVED → RECEIVED`।
- **রেকর্ড সংযোগ:** `import_receipt` + `import_receipt_line` (per product, received qty, shortage, damage)। ঘাটতি হলে supplier/insurer claim রেকর্ড `import_claim`।
- **পোস্টিং:** GRN পোস্টে provisional landed cost-এ স্টক ইন (Dr Inventory / Cr GRN Accrual বা Import Clearing)।

### ধাপ ৬ — চূড়ান্ত আমদানি খরচ, মিলিয়ে দেখা ও ফাইল বন্ধ

- **দায়িত্ব:** Accounts + Import।
- **ইনপুট:** সব খরচের বিল (freight, insurance, bank, duty, C&F, port, transport) — আনুমানিক/চূড়ান্ত।
- **অনুমোদন:** ফাইনাল Landed Cost অনুমোদন।
- **স্ট্যাটাস:** `RECEIVED → COST_ESTIMATED → COST_FINALIZED → CLOSED`।
- **রেকর্ড সংযোগ:** `import_cost` → `import_cost_allocation` → `landed_cost`।
- **পোস্টিং:** চূড়ান্ত খরচ ও পার্থক্য (variance) সমন্বয়; স্টক ও COGS-এ delta।

### জটিল বাস্তব পরিস্থিতি — কোন রেকর্ড কোথায় যুক্ত হবে

| পরিস্থিতি | ডেটা মডেল সমাধান |
|---|---|
| এক PO → একাধিক শিপমেন্ট | `import_shipment_po` (M:N) + per-shipment line qty; PO line-এ ordered qty, shipment line-এ shipped qty |
| এক শিপমেন্টে একাধিক PO | একই M:N টেবিল; shipment-এর invoice value একাধিক PO থেকে যোগ |
| একাধিক দফায় পণ্য গ্রহণ | `import_receipt` একাধিক; প্রতিটি `import_receipt_line`-এ received qty; মোট received ≤ invoice/shipment qty |
| LC সংশোধন (amendment) | `import_lc_amendment` (আগের ও নতুন ভ্যালু, তারিখ, কারণ); LC-এর effective value সর্বশেষ version |
| পণ্য পাওয়ার পরে খরচের বিল আসা | `import_cost` সরাসরি `import_file`-এ যুক্ত (product-wise বা file-level); Landed Cost recompute করে delta পোস্ট |
| নথি ↔ কোন রেকর্ড | `import_document` (file/shipment/clearance/receipt-এ polymorphic link: `owner_type`, `owner_id`) |
| খরচ ↔ কোন রেকর্ড | `import_cost` file-level বা product/receipt-line-ভিত্তিক allocation |
| পেমেন্ট ↔ কোন রেকর্ড | `import_payment` LC-wise; প্রতিটি পেমেন্ট bank account (`CoA l4`) ও exchange rate যুক্ত |
| স্টক ↔ কোন রেকর্ড | `import_receipt_line` → inventory movement (branchTransfer/material pattern) |

---

## ৩. আমদানি খরচ, স্টক ও হিসাবরক্ষণ

### ৩.১ খরচ কোথায় রেকর্ড হবে

সব খরচ একটি **খরচ তালিকা (cost head)**-এর মাধ্যমে `import_cost`-এ রেকর্ড হবে, প্রতিটি খরচের একটি ভিত্তি (allocation basis) থাকবে — সরাসরি পণ্যে (direct) বা যৌথ (joint)।

| খরচের ধরন | রেকর্ড | সাধারণ বরাদ্দ ভিত্তি |
|---|---|---|
| পণ্যের মূল্য (FOB) | `import_po_line` / invoice line | সরাসরি (direct) |
| Freight (সমুদ্র/বিমান) | `import_cost` (cost_head=FREIGHT) | ওজন বা আয়তন |
| Insurance | `import_cost` | invoice value |
| Bank charge / LC commission | `import_cost` | invoice value (বা file-level) |
| শুল্ক (Customs Duty) | `import_clearance` / `bill_of_entry` | HS-wise assessed value (প্রতি HS-এ) |
| VAT / AT | `import_clearance` | recoverable হলে আলাদা ট্যাক্স লেজার; অ-recoverable হলে খরচে |
| C&F বিল | `import_cost` | ওজন বা আয়তন |
| পোর্ট চার্জ | `import_cost` | invoice value বা ওজন |
| স্থানীয় পরিবহন | `import_cost` | ওজন বা আয়তন |

### ৩.২ বরাদ্দের (allocation) নিয়ম

- **সরাসরি বরাদ্দ:** পণ্যের নিজস্ব মূল্য (unit price × qty) সরাসরি সেই পণ্যের খরচে।
- **যৌথ খরচ:** মূল্য (value), পরিমাণ (qty), ওজন (weight), আয়তন (volume) — এর যেকোনো একটির অনুপাতে ভাগ।
- **একই খরচ দুবার যোগ হওয়া রোধ:** প্রতি `import_cost` একটি ইউনিক লাইন (unique key: `import_file_id + cost_head + bill_no + amount`)। একই বিল পুনরায় এন্ট্রি দিলে সিস্টেম duplicate হিসেবে ধরবে (unique constraint + UI warning)।
- **রাউন্ডিং:** প্রতি লাইনে ২ দশমিক ঘরে round; শেষ লাইনটি residual বহন করবে যাতে মোট অপরিবর্তিত থাকে। উদাহরণ: ১০,০০০ কে ৩,০০০ ওজনে ভাগ করলে ৩,৩৩৩.৩৩ + ৬,৬৬৬.৬৭ = ১০,০০০.০০।
- **ভিত্তি স্ন্যাপশট:** খরচ পোস্টের মুহূর্তে ব্যবহৃত ভিত্তি (weight/value) ও হার `import_cost_allocation`-এ সংরক্ষিত থাকবে, যাতে পরে weight বদলালেও পুরোনো হিসাব নড়ে না যায়।

### ৩.৩ আনুমানিক ও চূড়ান্ত Landed Cost

- পণ্য গ্রহণের সময় যা খরচ জানা আছে তা দিয়ে **provisional landed cost** তৈরি হবে (estimate)।
- পরে খরচের চূড়ান্ত বিল এলে **final landed cost** recompute হবে; পার্থক্য (variance) দুই ভাগে বণ্টিত হবে:
  1. **বিক্রি হয়ে যাওয়া একক:** variance-এর সেই অংশ COGS / "Landed Cost Adjustment" লেজারে (P&L)।
  2. **হাতে থাকা স্টক:** variance-এর সেই অংশ স্টক ভ্যালুতে (Inventory)।
- **আংশিক বিক্রি হওয়া অবস্থায়:** খরচ বণ্টন হয় মোট বরাদ্দকৃত একক-প্রতি হারে; ইতিমধ্যে বিক্রি হওয়া এককের জন্য খরচ সমন্বয় COGS-এ, অবশিষ্ট স্টকের জন্য Inventory-তে।
- বিদ্যমান ERP-এর স্টক মূল্যায়ন (weighted average/closing stock) পদ্ধতির সঙ্গে মিলিয়ে delta পোস্ট করতে হবে — দ্বৈত গণনা এড়াতে শুধু delta পোস্ট হবে, সম্পূর্ণ revaluation নয়।

### ৩.৪ বিদেশি মুদ্রার চালান, স্থানীয় মুদ্রা, আংশিক পেমেন্ট ও বিনিময় হার পার্থক্য (ডেবিট-ক্রেডিট উদাহরণ)

ধরা যাক: LC/Invoice value **USD 4,000**, বুকিং হার **১ USD = 120 BDT** → BDT 480,000। পেমেন্ট দুই দফায়।

**১) চালান/পেয়েবল বুকিং (goods received):**

```
Dr  Inventory – Import Stock        480,000
    Cr  Foreign Supplier / LC Payable        480,000
```

**২) প্রথম আংশিক পেমেন্ট USD 1,500, হার 121 (BDT 181,500):**

```
Dr  Foreign Supplier / LC Payable   180,000   (1,500 × 120, বুকিং হার)
Dr  Exchange Loss (FX)                1,500   (1,500 × (121−120))
    Cr  Bank (USD/BDT account)               181,500
```

**৩) দ্বিতীয় পেমেন্ট USD 2,500, হার 118 (BDT 295,000):**

```
Dr  Foreign Supplier / LC Payable   300,000   (2,500 × 120)
    Cr  Bank (USD/BDT account)               295,000
    Cr  Exchange Gain (FX)                     5,000   (2,500 × (120−118))
```

**ফল:** পেয়েবল শূন্য; নেট FX = Loss 1,500 − Gain 5,000 = **নেট Gain 3,500** (P&L-এ)। ইনভেন্টরি প্রথমে 480,000 (পরে landed cost delta যোগ হবে)।

### ৩.৫ পূর্ণ সংখ্যাগত উদাহরণ — দুই পণ্য, আংশিক গ্রহণ, পরে আসা একটি খরচের বিল

#### ধাপ ক) চালান ও আনুমানিক খরচ

মুদ্রা: USD, বিনিময় হার **১ USD = 120 BDT**।

| পণ্য | পরিমাণ | একক দাম (USD) | invoice value (USD) | invoice value (BDT) | একক ওজন | মোট ওজন |
|---|---|---|---|---|---|---|
| Product A | 1,000 pcs | 2.00 | 2,000 | 240,000 | 1 kg | 1,000 kg |
| Product B | 500 pcs | 4.00 | 2,000 | 240,000 | 4 kg | 2,000 kg |
| **মোট** | | | **4,000** | **480,000** | | **3,000 kg** |

খরচ (BDT):

| খরচ | পরিমাণ (BDT) | বরাদ্দ ভিত্তি |
|---|---|---|
| Freight | 60,000 | ওজন |
| Insurance | 6,000 | মূল্য |
| LC charge (commission/document — `lc_charge`, স্টকে যোগ) | 12,000 | মূল্য |
| Customs duty (১৫% CIF) | নিচে হিসাব | HS/CIF |
| Port charge | 10,000 | ওজন |
| Local transport | 12,000 | ওজন |

বরাদ্দ অনুপাত: মূল্য = A 50% / B 50%; ওজন = A 1,000/3,000 = 33.3333% / B 66.6667%.

**CIF ও শুল্ক (প্রতি পণ্যে):**
- A CIF = 240,000 + Freight-A + Insurance-A
  - Freight-A = 60,000 × 1,000/3,000 = **20,000.00**
  - Insurance-A = 6,000 × 50% = **3,000.00**
  - A CIF = 240,000 + 20,000 + 3,000 = **263,000.00**
  - Duty-A (১৫%) = 263,000 × 15% = **39,450.00**
- B CIF = 240,000 + Freight-B + Insurance-B
  - Freight-B = 60,000 × 2,000/3,000 = **40,000.00**
  - Insurance-B = 3,000.00
  - B CIF = **283,000.00**
  - Duty-B (১৫%) = 283,000 × 15% = **42,450.00**
- মোট শুল্ক = 81,900.00

#### ধাপ খ) আনুমানিক (provisional) Landed Cost — C&F বিল এখনো আসেনি

প্রথমে ধরছি C&F বিল (25,000) পরে আসবে, তাই provisional হিসাবে C&F বাদে:

| উপাদান (BDT) | Product A | Product B |
|---|---|---|
| পণ্যের মূল্য | 240,000.00 | 240,000.00 |
| Freight | 20,000.00 | 40,000.00 |
| Insurance | 3,000.00 | 3,000.00 |
| Bank charge | 6,000.00 | 6,000.00 |
| Customs duty | 39,450.00 | 42,450.00 |
| Port charge | 3,333.33 | 6,666.67 |
| Local transport | 4,000.00 | 8,000.00 |
| **Provisional মোট** | **315,783.33** | **346,116.67** |

- Provisional প্রতি একক: A = 315,783.33 / 1,000 = **315.78** ; B = 346,116.67 / 500 = **692.23**

#### ধাপ গ) আংশিক গ্রহণ (Receipt 1) — provisional খরচে

- RCV-1: A 600 pcs, B 300 pcs।
  - A = 600 × 315.78333 = **189,470.00**
  - B = 300 × 692.23334 = **207,670.00**
  - **Receipt-1 স্টক ভ্যালু = 397,140.00**

#### ধাপ ঘ) চূড়ান্ত খরচ আসার আগে কিছু পণ্য বিক্রি

RCV-1 থেকে বিক্রি: A 500 pcs, B 100 pcs (provisional খরচে)।

- COGS: A = 500 × 315.78333 = 157,891.67 ; B = 100 × 692.23334 = 69,223.33 → **COGS = 227,115.00**
- হাতে থাকে: A 100 pcs, B 200 pcs → স্টক ভ্যালু = A 31,578.33 + B 138,446.67 = **170,025.00**
- যাচাই: Receipt-1 397,140.00 − COGS 227,115.00 = 170,025.00 ✔

#### ধাপ ঙ) পরে আসা খরচের বিল (C&F 25,000) — চূড়ান্ত Landed Cost ও সমন্বয়

C&F বিল 25,000 ওজনে ভাগ: A = 25,000 × 1,000/3,000 = **8,333.33**; B = 25,000 × 2,000/3,000 = **16,666.67**।
একক-প্রতি যোগ: A = 8,333.33/1,000 = **8.33333**; B = 16,666.67/500 = **33.33334**।

**চূড়ান্ত (final) Landed Cost:**

| উপাদান (BDT) | Product A | Product B |
|---|---|---|
| Provisional মোট | 315,783.33 | 346,116.67 |
| + C&F বিল | 8,333.33 | 16,666.67 |
| **Final মোট** | **324,116.66** | **362,783.34** |

- **Final প্রতি একক:** A = 324,116.66 / 1,000 = **324.12** ; B = 362,783.34 / 500 = **725.57**
- মোট Landed Cost = 324,116.66 + 362,783.34 = **686,900.00**
- খরচ-মোট যাচাই: 480,000 + 60,000 + 6,000 + 12,000 + 81,900 + 10,000 + 25,000 + 12,000 = **686,900.00** ✔

**ইতিমধ্যে বিক্রি হওয়া একক ও অবশিষ্ট স্টকের সমন্বয়:**

C&F variance প্রথমে ইতিমধ্যে গৃহীত (received) এককের উপর প্রযোজ্য হবে:

- Product A: গৃহীত 600 pcs → variance = 600 × 8.33333 = **5,000.00**
  - বিক্রি 500 pcs অংশ → 500 × 8.33333 = **4,166.67** → COGS adjustment
  - স্টকে 100 pcs অংশ → 100 × 8.33333 = **833.33** → Inventory বৃদ্ধি
- Product B: গৃহীত 300 pcs → variance = 300 × 33.33334 = **10,000.00**
  - বিক্রি 100 pcs অংশ → 100 × 33.33334 = **3,333.33** → COGS adjustment
  - স্টকে 200 pcs অংশ → 200 × 33.33334 = **6,666.67** → Inventory বৃদ্ধি
- এখনো গ্রহণ হয়নি (Receipt-2) একক নিজের শেয়ার বহন করবে: A 400 × 8.33333 = 3,333.33 ; B 200 × 33.33334 = 6,666.67

**সমন্বয় ডেবিট-ক্রেডিট:**

```
Dr  Inventory (A ও B stock অংশ)        7,500.00   (833.33 + 6,666.67)
Dr  COGS / Landed Cost Adjustment      7,500.00   (4,166.67 + 3,333.33)
Dr  Goods-in-Transit (Receipt-2 শেয়ার) 10,000.00   (3,333.33 + 6,666.67)
    Cr  C&F Payable                             25,000.00
```
সমন্বয় যাচাই: ডেবিট 7,500 + 7,500 + 10,000 = ক্রেডিট **25,000.00** ✔ (Receipt-2 পোস্টের সময় Goods-in-Transit-এর এই 10,000 স্টকে স্থানান্তরিত হবে — নতুন খরচ হিসেবে নয়।)

#### ধাপ চ) Receipt 2 — final খরচে

- RCV-2: A 400, B 200 (final একক খরচে)
  - A = 400 × 324.11666 = **129,646.66**
  - B = 200 × 725.56668 = **145,113.34**
  - **Receipt-2 স্টক ভ্যালু = 274,760.00**

#### ধাপ ছ) পূর্ণ যাচাই (reconciliation)

- **চূড়ান্ত COGS:** A 500 × 324.11666 = 162,058.33 ; B 100 × 725.56668 = 72,556.67 → **234,615.00**
  - যাচাই: provisional COGS 227,115.00 + adjustment 7,500.00 = 234,615.00 ✔
- **চূড়ান্ত ক্লোজিং স্টক:** A 500 × 324.11666 = 162,058.33 ; B 400 × 725.56668 = 290,226.67 → **452,285.00**
  - যাচাই: provisional stock 170,025.00 + stock adjustment 7,500.00 + Receipt-2 274,760.00 = 452,285.00 ✔
- **COGS + Closing Stock =** 234,615.00 + 452,285.00 = **686,900.00 = মোট Landed Cost** ✔

---

## ৪. স্ক্রিন, ডেটা ও রিপোর্ট

### ৪.১ মূল স্ক্রিনগুলোর তালিকা

| # | স্ক্রিন | রুট (প্রস্তাব) | ভূমিকা |
|---|---|---|---|
| ১ | Import File List | `importtrade/files` | চলমান/all আমদানি ফাইল, status filter |
| ২ | Import File Detail | `importtrade/file/{id}` | হেডার + ট্যাব (Orders, LC, Shipment, Docs, Receipts, Costs, Landed Cost, Accounting) |
| ৩ | Foreign Supplier | `importtrade/supplier` | বিদেশি সাপ্লায়ার master (currency, country) |
| ৪ | Foreign Purchase Order / Proforma | `importtrade/po` | PO ও Proforma Invoice এন্ট্রি |
| ৫ | LC & Payment | `importtrade/lc` | LC খোলা/amendment, TT, আংশিক পেমেন্ট, বিনিময় হার |
| ৬ | Shipment & Documents | `importtrade/shipment` | BL/AWB, container, ETA, নথি vault |
| ৭ | Clearance / Bill of Entry | `importtrade/clearance` | BOE, শুল্ক-কর, C&F |
| ৮ | Goods Receipt (GRN) | `importtrade/receipt` | আংশিক গ্রহণ, ঘাটতি/ক্ষতি |
| ৯ | Cost & Landed Cost | `importtrade/landed-cost` | খরচ বরাদ্দ, provisional/final |
| ১০ | Reports | `importtrade/reports` | import রিপোর্ট সেট |

### ৪.২ প্রতিটি মূল স্ক্রিনের প্রয়োজনীয় ফিল্ড, যাচাই, অ্যাকশন, স্ট্যাটাস

**ক) Import File**
- ফিল্ড: `file_no` (auto), supplier, currency, invoice_no, incoterm (FOB/CIF/CFR), booking rate, branch, warehouse, expected ETA, status।
- বাধ্যতামূলক যাচাই: supplier ও currency অবশ্যই; invoice value > 0; booking rate > 0।
- অ্যাকশন: Save, Advance Status, Attach Document।
- স্ট্যাটাস: DRAFT → … → CLOSED।

**খ) Foreign Purchase Order / Proforma**
- ফিল্ড: PO নম্বর, তারিখ, supplier, currency, প্রতিটি লাইন (product, HS Code, qty, unit price, weight, volume), Incoterm।
- যাচাই: qty > 0, unit price > 0, HS Code format, মোট = লাইনসমূহের যোগফল।
- অ্যাকশন: Save, Confirm (PO_ISSUED), Amend।
- স্ট্যাটাস: DRAFT → CONFIRMED।

**গ) LC & Payment**
- ফিল্ড: `lc_no`, `lc_type` (Sight/Usance), `lc_amount`, currency, ব্যাংক (CoA l4), opening date, expiry, margin %, amendment তালিকা, প্রতিটি payment (date, amount_fc, rate, amount_bdt, mode, banker ref)।
- যাচাই: sum(payment) ≤ lc_amount + tolerance; rate > 0; date ক্রম; amendment হলে নতুন value ≥ পুরোনো।
- অ্যাকশন: Open LC, Add Payment, Amend LC, Close।
- স্ট্যাটাস: LC_OPENED → PARTIALLY_PAID → LC_SETTLED।

**ঘ) Shipment & Documents**
- ফিল্ড: `shipment_no`, BL/AWB, vessel/flight, forwarder, container, ETD, ETA, port, linked PO ও shipped qty।
- যাচাই: shipped qty ≤ PO ordered qty + tolerance; BL নম্বর ইউনিক।
- অ্যাকশন: Book, Update ETA, Upload Document, Mark Arrived।
- স্ট্যাটাস: BOOKED → IN_TRANSIT → ARRIVED।

**ঙ) Clearance / Bill of Entry**
- ফিল্ড: `boe_no`, BOE date, HS-wise assessed value, duty, VAT/AT, surcharge, C&F agent, payment mode/date।
- যাচাই: duty ≥ 0; assessed value > 0; HS অবশ্যই; unpaid duty থাকলে warning।
- অ্যাকশন: Save, Pay Duty (bank voucher), Mark Cleared।
- স্ট্যাটাস: UNDER_CLEARANCE → CLEARED।

**চ) Goods Receipt (GRN)**
- ফিল্ড: challan, warehouse, per line received qty, shortage, damage, remarks।
- যাচাই: cumulative received ≤ invoice/shipment qty; shortage ≤ ordered; warehouse বাধ্যতামূলক।
- অ্যাকশন: Save (draft), Post (provisional stock + posting)।
- স্ট্যাটাস: PARTIALLY_RECEIVED → RECEIVED।

**ছ) Cost & Landed Cost**
- ফিল্ড: cost_head, bill_no, amount_bdt, date, supplier/agent, allocation basis, per-line allocation (auto, editable with reason), provisional/final flag।
- যাচাই: amount > 0; duplicate bill detection (unique key); allocation মোট = cost amount; rounding residual = 0।
- অ্যাকশন: Save Estimate, Finalize, Post Variance।
- স্ট্যাটাস: ESTIMATED → FINALIZED।

### ৪.৩ প্রস্তাবিত ডেটাবেস টেবিল, মূল ফিল্ড ও সম্পর্ক

| টেবিল | মূল ফিল্ড | সম্পর্ক |
|---|---|---|
| `import_file` | id, company_id, branch_id, file_no, foreign_supplier_id, currency_id, invoice_no, incoterm, booking_rate, status, eta | 1→N সব নিচের টেবিল |
| `foreign_supplier` | id, name, country, currency_id, payment_term, is_foreign | 1→N `import_file` |
| `import_po` | id, import_file_id, po_no, date, currency_id, status | N→1 `import_file`; 1→N `import_po_line` |
| `import_po_line` | id, po_id, product_id, hs_code, qty, unit_price, weight, volume | N→1 `import_po`, N→1 `product` |
| `import_lc` | id, import_file_id, lc_no, lc_type, bank_account_id, amount_fc, currency_id, booking_rate, status | N→1 `import_file`; 1→N `import_lc_amendment`, `import_payment` |
| `import_lc_amendment` | id, lc_id, old_amount, new_amount, date, reason | N→1 `import_lc` |
| `import_payment` | id, import_file_id, lc_id, date, amount_fc, rate, amount_bdt, mode, bank_account_id, voucher_ref | N→1 `import_file`/`import_lc` |
| `import_shipment` | id, import_file_id, shipment_no, bl_no, vessel, container, etd, eta, port, status | N→1 `import_file`; M:N `import_po` (via `import_shipment_po`) |
| `import_shipment_po` | shipment_id, po_id | M:N |
| `import_document` | id, owner_type, owner_id, doc_type, file_path, meta | polymorphic → file/shipment/clearance/receipt |
| `import_clearance` | id, import_file_id, boe_no, boe_date, cnf_agent, status | N→1 `import_file`; 1→N `bill_of_entry_line` |
| `bill_of_entry_line` | id, clearance_id, hs_code, assessed_value, duty, vat, at, surcharge | N→1 `import_clearance` |
| `import_receipt` | id, import_file_id, shipment_id, challan_no, warehouse_id, status | N→1 `import_file`; 1→N `import_receipt_line` |
| `import_receipt_line` | id, receipt_id, product_id, received_qty, shortage_qty, damage_qty | N→1 `import_receipt`, `product` |
| `import_claim` | id, import_file_id, type(supplier/insurance), amount, status | N→1 `import_file` |
| `import_cost` | id, import_file_id, cost_head, bill_no, amount_bdt, cost_date, supplier_id, basis, is_final | N→1 `import_file`; 1→N `import_cost_allocation` |
| `import_cost_allocation` | id, cost_id, product_id, allocated_amount, method, rounding_adj | N→1 `import_cost`, `product` |
| `landed_cost` | id, import_file_id, product_id, provisional_total, final_total, per_unit, version, status | N→1 `import_file` |
| `hs_code` | id, code, description, duty_rate, vat_rate, effective_from, effective_to, source | 1→N `import_po_line`, `bill_of_entry_line` |
| `import_posting` | id, import_file_id, ref_type, ref_id, version, posted, posting_ref, posted_at | idempotency key (unique) |

### ৪.৪ কখন হিসাব/স্টক পোস্টিং হবে ও দ্বৈত পোস্টিং প্রতিরোধ

| ট্রিগার | পোস্টিং | দ্বৈত প্রতিরোধ |
|---|---|---|
| GRN Post (provisional) | Dr Inventory / Cr GRN Accrual (provisional landed cost) | `import_posting`-এ unique key `(file_id,'receipt',receipt_id,version)`; posted=true হলে আর পোস্ট নয় |
| Payment | Dr Foreign Supplier Payable / Cr Bank (+FX diff) | `import_payment.voucher_ref` unique; একই payment re-post blocked |
| Cost Finalize / Variance | Dr/Cr Inventory & COGS / Cr Import Clearing (delta) | `(file_id,'cost',cost_id,version)` unique; শুধু delta |
| File Close | Final reconciliation entry | `(file_id,'close',1)` unique, একবারই |

মূল নীতিমালা:
- প্রতিটি পোস্টিং একটি DB transaction-এ; ব্যর্থ হলে rollback।
- প্রতিটি পোস্টিং `import_posting`-এ posted flag ধরে রাখবে; UI/batch re-submit করলেও post একবারই।
- পোস্ট করা লেনদেন edit/delete করা যাবে না — শুধু reversal/adjustment entry (নতুন version)।
- সার্ভার-সাইডে idempotency key (আগে থেকেই বিদ্যমান থাকলে duplicate refusal)।

### ৪.৫ ভূমিকা-ভিত্তিক অনুমতি

| অনুমতি | Purchase | Import | Accounts | Warehouse | Management |
|---|---|---|---|---|---|
| `import.file.view` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `import.file.create` | ✓ | ✓ | — | — | ✓ |
| `import.po.manage` | ✓ | ✓ | — | — | ✓ |
| `import.lc.manage` | — | ✓ | ✓ | — | ✓ |
| `import.payment.manage` | — | — | ✓ | — | ✓ |
| `import.clearance.manage` | — | ✓ | ✓ | — | ✓ |
| `import.receipt.post` | — | — | — | ✓ | ✓ |
| `import.cost.manage` | — | ✓ | ✓ | — | ✓ |
| `import.landedcost.finalize` | — | ✓ | ✓ | — | ✓ |
| `import.file.close` | — | — | ✓ | — | ✓ |
| `import.report.view` | ✓ | ✓ | ✓ | ✓ | ✓ |

- পোস্ট করা লেনদেন সংশোধন: reversal+new version, কে/কখন (`posted_by`, `posted_at`) ও change-log সংরক্ষণ (`import_posting`, `import_change_log`)।
- অনুমোদন: `import.lc.approve`, `import.close.approve` (Management)।

### ৪.৬ রিপোর্ট

| রিপোর্ট | উদ্দেশ্য | ভিত্তি |
|---|---|---|
| Import Register | চলমান ও বন্ধ ফাইলের তালিকা, status-wise | `import_file` + `landed_cost` |
| Shipment Status & Delay | ETA-covered, বিলম্বিত, আসন্ন সময়সীমা | `import_shipment` ETA বনাম আজ |
| LC & Bank Outstanding | LC-ভিত্তিক বাকি, ব্যাংক লায়াবিলিটি | `import_lc` − `import_payment` |
| Supplier Due | বিদেশি সাপ্লায়ার বাকি | invoice value − payment − credit |
| Estimate vs Actual Cost | provisional বনাম final variance | `landed_cost` (estimate/final) |
| Product-wise Landed Cost | পণ্যভিত্তিক চূড়ান্ত একক খরচ ও মুভমেন্ট | `landed_cost` + stock |
| Clearance Pending | CLEARED-এর অসম্পূর্ণ কাজ (GRN বাকি, খরচ বাকি) | status + খরচ অনুমান |

প্রথম দিকে generic report engine (`ReportConfig.kt` + `ReportEndpoints.kt`) ব্যবহার; LC outstanding ও variance-এর মতো ব্যতিক্রমী রিপোর্ট native (`ui/reports/`)।

---

## ৫. বাংলাদেশের জন্য কনফিগারেশন ও বাস্তবায়ন

### ৫.১ HS Code, নথি ও শুল্ক-কর কনফিগার

- `hs_code` master: `code`, `description`, `duty_rate`, `vat_rate`, `effective_from`, `effective_to`, `source`।
- **হারের কার্যকর তারিখ:** প্রতিটি আমদানি লাইনে শুধু HS Code এর FK নয়, বরং সেই মুহূর্তের **ধার্য হার ও নিয়মের স্ন্যাপশট** সংরক্ষণ হবে (`bill_of_entry_line`, `import_po_line.applied_duty_rate`)। ফলে হার পরে বদলালেও পুরোনো ফাইলের হিসাব অপরিবর্তিত থাকবে।
- **অপরীক্ষিত হার:** কোনো হার/নিয়ম অনুমান করে "নিশ্চিত" হিসেবে দেখানো হবে না; `source` ও `effective_from` ছাড়া হার active করা যাবে না, এবং যাচাই না করা হার `unverified` ফ্ল্যাগে থাকবে।
- নথি টাইপ কনফিগারযোগ্য (Commercial Invoice, Packing List, BL/AWB, COO, Insurance, BOE)।

### ৫.২ কোন কর্তৃপক্ষের উৎস থেকে যাচাই

| বিষয় | যাচাইয়ের উৎস |
|---|---|
| HS Code ও শুল্ক/Supplementary Duty/VAT হার | NBR (National Board of Revenue) ও বাংলাদেশ কাস্টমসের সক্রিয় Tariff |
| Bill of Entry ও কাস্টমস পদ্ধতি | বাংলাদেশ কাস্টমস (ASYCUDA World) |
| আমদানি নীতি, নিষিদ্ধ/সীমিত পণ্য, লাইসেন্স | আমদানি নীতি আদেশ (Import Policy Order) — বাণিজ্য মন্ত্রণালয় |
| মুদ্রা, LC ও FX নিয়ন্ত্রণ, remittance নির্দেশনা | বাংলাদেশ ব্যাংক (Bangladesh Bank) |
| জাহাজ/বন্দর প্রক্রিয়া | চট্টগ্রাম বন্দর/কাস্টমস |

- **বাহ্যিক ইন্টিগ্রেশন** (ASYCUDA World, Bangladesh Bank FX, NBR ট্যারিফ API): প্রাপ্যতা যাচাই না হওয়া পর্যন্ত **যাচাইসাপেক্ষ** ধরা হবে; প্রথম সংস্করণে ম্যানুয়াল এন্ট্রি, পরে ইন্টিগ্রেশন।
- কোনো নির্দিষ্ট হার/নিয়ম এখানে "সত্য" হিসেবে লেখা নেই — বাস্তবায়নের আগে সংশ্লিষ্ট কর্তৃপক্ষের সর্বশেষ নির্দেশনা দিয়ে কনফিগার করতে হবে।

### ৫.৩ সংস্করণ ও অগ্রাধিকার (Phased Delivery)

#### সংস্করণ ১ (MVP) — একটি আমদানি ফাইল শুরু থেকে হিসাব বন্ধ

অবশ্যই থাকবে: ফাইল তৈরি → foreign PO → LC/TT ও আংশিক পেমেন্ট → shipment ও নথি → clearance/BOE → আংশিক GRN → provisional ও final Landed Cost → স্টক ও হিসাব পোস্টিং → import register রিপোর্ট।
পুনর্ব্যবহার: auth, permission, bank, inventory engine, reports engine, voucher engine।

#### সংস্করণ ২

- এক PO-এ একাধিক শিপমেন্ট / এক শিপমেন্টে একাধিক PO (M:N পূর্ণ)।
- LC amendment পূর্ণ প্রবাহ।
- Estimate vs Actual variance রিপোর্ট, supplier due, LC outstanding।
- Document vault পূর্ণতা, ঘাটতি/বীমা claim।

#### সংস্করণ ৩

- ASYCUDA/Bangladesh Bank ইন্টিগ্রেশন (যাচাই সাপেক্ষ)।
- Multi-currency revaluation, বিনিময় হার স্বয়ংক্রিয়।
- Dashboard ও notification, মোবাইল অনুমোদন প্রবাহ।

### ৫.৪ প্রতিটি ধাপে নির্ভরশীলতা, সম্পন্নতার শর্ত ও পরীক্ষণ

| ধাপ | নির্ভরশীলতা | সম্পন্নতার যাচাইযোগ্য শর্ত | গুরুত্বপূর্ণ পরীক্ষা |
|---|---|---|---|
| Import File তৈরি | supplier, currency master | ফাইল সেভ ও status=DRAFT | supplier ছাড়া সেভ আটকাবে |
| Foreign PO | Import File | PO লাইন মোট = header value | অশূন্য qty/দাম যাচাই |
| LC/Payment | PO, ব্যাংক CoA | sum(payment) ≤ lc_amount | partial payment, FX diff সঠিক |
| Shipment | PO | shipped qty ≤ ordered | এক PO একাধিক shipment |
| Clearance/BOE | Shipment | duty ≥ 0, BOE নম্বর ইউনিক | unpaid duty warning |
| GRN (partial) | Clearance | cumulative received ≤ invoice qty | দুই দফায় গ্রহণ |
| Provisional Landed Cost | GRN | allocation মোট = cost amount | rounding residual=0 |
| Final Landed Cost + variance | খরচ বিল | COGS+Stock = মোট cost | বিক্রি-পরবর্তী সমন্বয় মেলে |
| Posting | সব | import_posting posted=true একবার | re-submit-এ duplicate আটকাবে |
| File Close | final cost | reconcile balanced | পোস্টের পরে edit blocked |

### ৫.৫ বাস্তবায়ন শুরুর আগে ব্যবসার মালিকের সিদ্ধান্ত

1. Backend: বিদ্যমান Laravel API সম্প্রসারণ, নাকি আলাদা সার্ভিস?
2. গুদাম (warehouse) আলাদা master হবে কি না (বর্তমানে শুধু selector)।
3. খরচ বরাদ্দের ডিফল্ট ভিত্তি (value/weight/volume) ও override নীতি।
4. VAT/AT কে Landed Cost-এ ধরা হবে, নাকি recoverable input হিসেবে আলাদা?
5. বিনিময় হারের উৎস (LC নেগোশিয়েশন/BB রেট/ম্যানুয়াল) ও revaluation নীতি।
6. অনুমোদন প্রবাহের ধাপ (LC, clearance, close)।
7. একাধিক মুদ্রা ও একাধিক ব্যাংকের জন্য চার্ট অফ অ্যাকাউন্ট কাঠামো।
8. ASYCUDA/Bangladesh Bank ইন্টিগ্রেশনের প্রাপ্যতা ও সময়সূচি।

---

## সংযুক্তি: দ্রুত সারসংক্ষেপ

- বিদ্যমান `ui/imports/` = Excel import; নতুন Trade-Import মডিউল আলাদা প্যাকেজে (`ui/importtrade/`, `data/repository/ImportRepository.kt`)।
- Accounts/Inventory/Bank/Reports/Permissions ইঞ্জিন পুনর্ব্যবহার; Product/Supplier/Order সম্প্রসারণ; Import File/LC/Shipment/Clearance/GRN/Landed Cost নতুন।
- পোস্টিং সার্ভার-সাইডে; `import_posting` idempotency key দিয়ে দ্বৈত পোস্টিং বন্ধ।
- Landed Cost: provisional → final, বিক্রি-পরবর্তী variance COGS ও Stock-এ ভাগ; উপরের সংখ্যাগত উদাহরণে COGS+Closing = মোট cost = 686,900.00 (যাচাইকৃত)।
- প্রথম সংস্করণে এক ফাইল শুরু থেকে বন্ধ পর্যন্ত পূর্ণ পথ থাকবে; বাংলাদেশ-নির্দিষ্ট হার/নিয়ম কর্তৃপক্ষের উৎস থেকে যাচাই করে কনফিগার করতে হবে।
