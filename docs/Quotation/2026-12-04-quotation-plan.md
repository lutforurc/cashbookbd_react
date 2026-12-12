# কোটেশন (Quotation) → বিক্রয় ইনভয়েস — প্ল্যান

তারিখ: ৪ ডিসেম্বর ২০২৬
অবস্থা: **শুধু প্ল্যান। কোড লেখা হয়নি।** নিচের "সিদ্ধান্ত বাকি" অংশের উত্তর পেলে কাজ শুরু হবে।

---

## ১. মালিকের চাওয়া

1. গ্রাহক এলে তাঁর জন্য একটি কোটেশন তৈরি করে তাঁকে দেওয়া হবে।
2. গ্রাহক কোটেশনের সব আইটেম নিতে পারেন, কিছু বাদ দিতে পারেন, পরিমাণ কম-বেশি করতে পারেন।
3. গ্রাহক কিনলে **ওই কোটেশন থেকেই সরাসরি বিক্রয় ইনভয়েস** তৈরি হবে।
4. ইনভয়েস তৈরির পর বাকি সব কাজ আগের মতোই চলবে: ডেলিভারি, পেমেন্ট, লেজার, স্টক।

---

## ২. এখন সিস্টেমে কী আছে (যাচাই করা, ৪ ডিসেম্বর ২০২৬)

### ২.১ কোটেশন
React, API বা মোবাইল কোথাও "quotation" নামে কোনো কোড নেই। `orders.order_type`-এ মাত্র তিনটি ধরন: 1 Purchase, 2 Sales, 3 Stock (`cashbook_api/app/Enums/Constant.php:19-23`)।

### ২.২ Sales Order মডিউল (সবচেয়ে কাছের জিনিস)
মেনু: **Admin → Orders**। এটি Sales মেনুতে নয়।

- **টেবিল:**
  - `orders`-এর মূল কলাম: id, branch_id, customer_id (পার্টির coa4_id), order_number, order_type, order_date, last_delivery_date, notes, status।
  - `order_details`-এর কলাম: order_id, product_id, order_rate, total_order, line_amount, notes, sort_order।
- **হিসাব:** কোনো লেজার, স্টক বা `main_trx_master` এন্ট্রি হয় না। কোটেশনের জন্য এটাই সঠিক।
- **প্রিন্ট:** প্রিন্ট ডিজাইনারে `sales_order` কাগজ আছে (`PrintTemplateController.php:42`, React `printTemplate.ts`)।
- **মোবাইল:** অর্ডার তৈরি, তালিকা, Delivery History আর Trading ইনভয়েসে অর্ডার পিকার আছে। Edit আর প্রিন্ট নেই।

**অর্ডার থেকে ইনভয়েসে রূপান্তর:**
- `Orders.tsx:1052-1060`, পথ `/invoice/sales?workflow=order&order=<id>&order_no=<no>`।
- **শুধু `TradingBusinessSales.tsx`** অর্ডার লোড করে (`:252-326`, "Select Sales Order" `:1665-1679`)।
- General, Electronics (Smart), Tiles (Elegant) আর Company Scheme (Partner) ফর্মে অর্ডার থেকে ভরার কিছু নেই। ওই শাখায় `?workflow=order` চুপচাপ উপেক্ষিত হয় (`invoiceWorkflow.ts:81-110`, `SalesIndex.tsx:110-129`)।
- সার্ভারে `TradingSalesController::salesOrderLineError` (`:605-688`) যাচাই করে:
  - শুধু অর্ডারের পণ্য বিক্রি করা যায়;
  - **দাম অর্ডারের দামের সমান হতে হবে**;
  - **পরিমাণ বাকি পরিমাণের বেশি হতে পারবে না**।
- ইনভয়েসে লিংক থাকে `inventory_sales_masters.order_no = orders.id`-এ। এক অর্ডার থেকে একাধিক আংশিক ইনভয়েস করা যায়।

### ২.৩ কোটেশনের জন্য Sales Order কেন যথেষ্ট নয়

| কোটেশনে যা দরকার | Sales Order-এ যা আছে |
|---|---|
| গ্রাহকের সাথে দর-কষাকষি, ইনভয়েসে আইটেম/দাম বদল | দাম বাঁধা, পরিমাণের সীমা আছে, শুধু অর্ডারের পণ্য |
| মেয়াদ (Valid until) | নেই। শুধু `last_delivery_date` |
| শর্তাবলি (Terms & conditions) | নেই। শুধু ২৫৬ অক্ষরের নোট |
| প্রতি লাইনে ডিসকাউন্ট, VAT, বিবরণ | নেই |
| নম্বরের ধারা (QT-…) | হাতে লেখা নম্বর, পুরো সিস্টেমে একটাই unique |
| অবস্থা: Draft / Sent / Accepted / Rejected / Expired / Converted | শুধু 1 Active / 2 Inactive। ইনভয়েস হলেও নিজে বদলায় না |
| সংশোধনের ইতিহাস (Rev 1, Rev 2…) | নেই। Edit করলে সব লাইন মুছে নতুন করে লেখা হয় |
| যেকোনো শাখার বিক্রয় ফর্মে রূপান্তর | শুধু Trading ফর্মে |

**সিদ্ধান্ত (প্রস্তাব):** Sales Order-কে টেনে কোটেশন বানানো হবে না। দামের বাঁধন, পরিমাণের সীমা আর শুধু-Trading — এই তিন নিয়ম কোটেশনের ঠিক উল্টো। Sales Order যেমন আছে থাকবে, কোটেশন হবে **আলাদা মডিউল**।

---

## ৩. প্রস্তাবিত নকশা

### ৩.১ মেনু ও অনুমতি
- মেনু (মালিকের সিদ্ধান্ত, ৫ ডিসেম্বর ২০২৬): **আলাদা প্রধান মেনু "Quotation"**। কোটেশনের সব ফর্ম, রিপোর্ট আর বাকি সব কিছু এর ভেতরে সাব-মেনু হয়ে থাকবে:
  - Quotation List
  - New Quotation
  - Quotation Register (রিপোর্ট)
  - Conversion Summary (রিপোর্ট)
  - Expiring Soon (রিপোর্ট)
  - Branch Settings → Modules-এ Quotation সুইচ বন্ধ থাকলে পুরো মেনুটাই লুকানো থাকবে।
- অনুমতি: `quotation.view`, `quotation.create`, `quotation.edit`, `quotation.convert`, `quotation.report`।
  - অনুমতিগুলো `config/route_permissions.php`-এ সঠিকভাবে map করতে হবে।
  - প্যাচ কমান্ডের permission sync-এ যোগ করতে হবে।
  - নতুন অনুমতি কেউ না পেলে fallback কী হবে ঠিক করতে হবে (দেখুন: opening permissions granted to nobody)।
- Branch Settings → Modules-এ নতুন সুইচ **Quotation**, ডিফল্ট বন্ধ। একসাথে যোগ করতে হবে:
  - `BRANCH_MODULES`
  - `BranchModuleEnabled` middleware-এর prefix
  - মোবাইলের `MenuPermissions.branchModules`

### ৩.২ টেবিল (raw SQL + প্যাচ কমান্ড `AddUnitTypeToBuildingUnits`)

**`quotations`**

| কলাম | ধরন | নোট |
|---|---|---|
| id | bigint PK | |
| company_id, branch_id | int | ডিফল্ট 1-এর উপর ছেড়ে দেওয়া যাবে না। সেভে লগইন করা ব্যবহারকারী থেকে বসাতে হবে |
| quotation_no | varchar(40) | নিজে থেকে, যেমন `QT-2612-0001`; শাখাভিত্তিক unique |
| revision | smallint, ডিফল্ট 0 | Rev 0, 1, 2… |
| parent_id | bigint null | যে কোটেশন থেকে revision হয়েছে |
| customer_id | int null | পার্টির coa4_id। নতুন গ্রাহক হলে null |
| prospect_name, prospect_mobile, prospect_address | varchar, utf8mb4 | গ্রাহক-তালিকায় না থাকলে (সিদ্ধান্ত ২) |
| quotation_date, valid_until | date | |
| status | tinyint | 1 Draft, 2 Sent, 3 Accepted, 4 Rejected, 5 Converted, 6 Superseded। Expired আলাদা সেভ হয় না, `valid_until` থেকে দেখানো হয় |
| subtotal, discount, vat, total | decimal(14,2) | |
| terms, notes | text, utf8mb4 | বাংলা লেখা যাবে |
| converted_sales_id | bigint null | প্রথম ইনভয়েসের `inventory_sales_masters.id` |
| created_by, updated_by, created_at, updated_at | | `created_at`-এ **ON UPDATE দেওয়া যাবে না** |

**`quotation_items`**

| কলাম | ধরন |
|---|---|
| id, quotation_id | |
| product_id | int (একই পণ্য দুবার থাকতে পারবে, ভিন্ন দামে বা বিবরণে) |
| description | varchar(512), utf8mb4 |
| qty, unit_id | decimal(14,3), int null |
| rate | decimal(14,2) |
| discount_type (amount/percent), discount | |
| vat_percent, line_total | |
| sort_order | |
| invoiced_qty | decimal(14,3), ডিফল্ট 0। আংশিক রূপান্তর হলে (সিদ্ধান্ত ৩) |

**ইনভয়েসে লিংক:** `inventory_sales_masters`-এ নতুন কলাম `quotation_id` (bigint null)। পুরনো `order_no` আলাদা থাকবে।

পুরো টেবিল `utf8mb4` হবে। কারণ পুরনো কিছু টেবিল latin1 হওয়ায় বাংলা লেখায় সেভ ব্যর্থ হয়েছিল।

### ৩.৩ স্ক্রিন (ওয়েব)
1. **Quotation তালিকা:**
   - অবস্থা অনুযায়ী ট্যাব (glowing pill): All, Draft, Sent, Accepted, Converted, Expired, Rejected।
   - সার্চ, তারিখের পরিসর আর গ্রাহক দিয়ে খোঁজা।
   - সারির কাজ: View/Print, Edit, Revise, Mark Sent/Accepted/Rejected, Create Invoice, Copy।
2. **কোটেশন ফর্ম:**
   - গ্রাহক নির্বাচন। গ্রাহক-তালিকায় না থাকলে নাম আর মোবাইল দিয়ে নতুন।
   - লাইন গ্রিড: পণ্য, বিবরণ, পরিমাণ, একক, দাম, ডিসকাউন্ট, VAT, মোট।
   - মেয়াদ (ডিফল্ট সিদ্ধান্ত ৫ অনুযায়ী), শর্তাবলি (শাখার ডিফল্ট শর্ত থেকে ভরা), নোট।
   - দুটি বোতাম: Save as Draft, আর Save & Print।
3. **Revise:**
   - একই নম্বরের পরের Rev তৈরি হয়, আগেরটা `Superseded` হয়ে ইতিহাসে থাকে।
   - Converted কোটেশন Revise বা Edit করা যাবে না।
4. **প্রিন্ট:** নতুন কাগজ `quotation`, প্রিন্ট ডিজাইনারে। দুই জায়গায় যোগ করতে হবে:
   - React: `printTemplate.ts`-এর `DocType`, `DOC_TYPES`, ফিল্ড ক্যাটালগ, ডিফল্ট লেআউট, আর `sampleDocument.ts`।
   - API: `PrintTemplateController::DOC_TYPES`।
   - কাগজে থাকবে: মেয়াদ, শর্তাবলি, Rev নম্বর, স্বাক্ষরের জায়গা।
5. **শাখার সেটিং:** Branch Settings → Invoice Setup-এ যোগ হবে:
   - ডিফল্ট মেয়াদ (দিন)
   - ডিফল্ট শর্তাবলি
   - নম্বরের prefix
   - এগুলো `metas`-এ রাখা হবে।

### ৩.৪ কোটেশন থেকে ইনভয়েস (মূল অংশ)
- "Create Invoice" চাপলে **শাখার নিজের বিক্রয় ফর্ম** খুলবে। পথ: `/invoice/sales?quotation=<id>`।
- **সব ফর্মের জন্য একটি সাধারণ লোডার**, যেমন `useQuotationPrefill()`। এটি API থেকে কোটেশন এনে ফর্মের লাইন, গ্রাহক আর ডিসকাউন্ট ভরে দেবে। প্রতিটি ফর্ম শুধু নিজের state-এ map করবে। পাঁচটি ফর্ম:
  - Trading (Essential)
  - General (Standard)
  - Electronics (Smart)
  - Tiles (Elegant)
  - Company Scheme (Partner)
- **কোটেশন বাঁধ্যতামূলক নয়:** ইনভয়েসে আইটেম যোগ, বাদ, পরিমাণ বা দাম বদল সব করা যাবে। অর্ডারের মতো কোনো `lineError` থাকবে না।
- **স্টক আর অন্যান্য যাচাই আগের মতোই:** ইনভয়েসের নিজের নিয়ম চলবে, যেমন স্টক না থাকলে আটকানো, plan limit।
- **সেভ:**
  - বিক্রয়ের store API `quotation_id` নেবে।
  - যাচাই করবে কোটেশনটি একই কোম্পানি ও শাখার, আর Converted বা Rejected নয়।
  - সফল হলে একই transaction-এ কোটেশনের status = Converted, আর `converted_sales_id` বসবে। আংশিক হলে `invoiced_qty` বাড়বে।
- **নতুন গ্রাহক (prospect):** ইনভয়েসের আগে গ্রাহক যোগ করতে হবে। ফর্মে "Add as customer" বোতাম থাকবে, নাম আর মোবাইল আগে থেকে ভরা।
- **ইনভয়েস Edit বা Delete:**
  - ইনভয়েস মুছে গেলে কোটেশন আবার Accepted-এ ফিরবে, আর `invoiced_qty` কমবে।
  - **কিছুই মোছা হবে না**, শুধু status বদলাবে।
- ইনভয়েসের প্রিন্টে "Ref: QT-…" দেখাবে।

### ৩.৫ রিপোর্ট
- **Quotation Register:** তারিখ, গ্রাহক, অবস্থা, মোট, কোন ইনভয়েস হয়েছে।
- **Conversion summary:** কতগুলো কোটেশন দেওয়া হলো, কতগুলো ইনভয়েস হলো (%), গড় সময়, বিক্রয়কর্মী অনুযায়ী।
- **Expiring soon:** আগামী ৩/৭ দিনে যেগুলোর মেয়াদ শেষ হবে।

### ৩.৬ মোবাইল
- কোটেশনের তালিকা, তৈরি, Edit আর Revise।
- প্রিন্ট বা PDF শেয়ার (WhatsApp)।
- "Create Invoice" চাপলে মোবাইলের বিক্রয় ফর্ম ভরা অবস্থায় খুলবে।
- `PermissionGate`-এ `module = "quotation"`।

---

## ৪. কাজের ধাপ

| ধাপ | কাজ | রিপো |
|---|---|---|
| ০ | নিচের সিদ্ধান্তগুলো নেওয়া | — |
| ১ | টেবিল + SQL ফাইল + প্যাচ কমান্ড; API: CRUD, নম্বর, status, revise; অনুমতি; module middleware | API |
| ২ | ওয়েব: তালিকা, ফর্ম, Revise, প্রিন্ট কাগজ (দুই জায়গা), শাখার সেটিং; i18n (en + bn); help topic | React + API |
| ৩ | রূপান্তর: সাধারণ লোডার + সিদ্ধান্ত ১-এর ফর্মে; store API-তে `quotation_id` ও status বদল; ইনভয়েস মুছলে ফেরত | React + API |
| ৪ | বাকি বিক্রয় ফর্মে লোডার | React |
| ৫ | রিপোর্ট | React + API |
| ৬ | মোবাইল | Mobile |

প্রতিটি ধাপের শেষে করতে হবে:
- `npm run help:check`, `npm run i18n:check`, build (আসল exit code), `php -l`
- মোবাইল ধাপে gradle compile আর টেস্ট
- কিছু মুছে পরীক্ষা করা যাবে না

---

## ৫. সিদ্ধান্ত বাকি (মালিকের)

1. **কোন বিক্রয় ফর্ম প্রথমে?** Trading (Essential), General (Standard), Electronics (Smart), Tiles (Elegant) না Company Scheme (Partner)? যে শাখাগুলো কোটেশন বেশি ব্যবহার করবে, তাদের ফর্ম আগে।
2. **নতুন গ্রাহক:** গ্রাহক-তালিকায় নেই এমন কাউকে শুধু নাম আর মোবাইল দিয়ে কোটেশন দেওয়া যাবে? নাকি আগে গ্রাহক যোগ করতে হবে?
3. **আংশিক রূপান্তর:** এক কোটেশন থেকে একাধিক ইনভয়েস (আজ কিছু, পরে বাকি), নাকি একবারেই পুরোটা?
4. **কোটেশন → Sales Order:** কিছু গ্রাহকের জন্য কি আগে Sales Order, পরে ইনভয়েস লাগে? লাগলে "Create Order" বোতামও থাকবে।
5. **মেয়াদ:**
   - ডিফল্ট কত দিন, ৭ না ১৫?
   - মেয়াদ পেরোলে রূপান্তর আটকাবে, নাকি শুধু সতর্ক করবে?
6. **কোটেশনের দাম:** ইনভয়েসে দাম বদলানো যাবে, নাকি কোটেশনের দামই থাকবে? প্রস্তাব: বদলানো যাবে।
7. **নম্বরের ধরন:** `QT-YYMM-0001` চলবে, নাকি অন্য কোনো ধরন?

---

### ৫.১ মালিকের উত্তর (৫ ডিসেম্বর ২০২৬)
1. **ফর্ম:** প্রথমে **Tiles (Elegant)**। রূপান্তর সবসময় শাখার নিজের বিক্রয় ফর্মে হয়; কোন শাখা কোন ফর্ম, তা আগে থেকেই শাখার সেটিং (inventory system) ঠিক করে। তাই আলাদা সেটিং লাগবে না। Tiles ছাড়া অন্য ফর্মের শাখায় "Create Invoice" আপাতত বন্ধ থাকবে, কারণসহ; সেই ফর্মগুলো পরে একই লোডারে যোগ হবে।
2. **গ্রাহক:**
   - কোটেশনে মোবাইল বা নাম লিখলে আগে গ্রাহক-তালিকায় খোঁজা হবে। পাওয়া গেলে সেই গ্রাহক বসবে, তাঁর তথ্যসহ।
   - না পেলে শুধু নাম আর মোবাইল দিয়ে কোটেশন চলবে।
   - **বিক্রয়ের সময় ভালোভাবে যাচাই:** কোটেশনের মোবাইল ভুল হতে পারে। তাই ইনভয়েসে যাওয়ার আগে মোবাইল আর নাম দিয়ে মিল খোঁজা গ্রাহকদের দেখানো হবে। অ্যাকাউন্টেন্ট একজন বিদ্যমান গ্রাহক নির্বাচন করবেন, অথবা "Add as customer" দিয়ে নতুন যোগ করবেন। গ্রাহক নিশ্চিত না হওয়া পর্যন্ত ইনভয়েস সেভ হবে না।
3. **কাজের ধারা:** কোটেশন কাজ দ্রুত করার জন্য। একাধিক ব্যবহারকারী কোটেশন এন্ট্রি করবেন, একজন অ্যাকাউন্টেন্ট সেগুলো ইনভয়েসে চূড়ান্ত করবেন। তাই অনুমতি আলাদা: `quotation.create`/`edit` এন্ট্রিকারীর, `quotation.convert` অ্যাকাউন্টেন্টের। রূপান্তর আংশিক বা পূর্ণ, দুটোই চলবে।
4. **সরাসরি বিক্রয় ইনভয়েস।** Sales Order ধাপ নেই।
5. **মেয়াদ:** ডিফল্ট ১৫ দিন, শাখায় বদলানো যায়; মেয়াদ পেরোলে শুধু সতর্কতা, আটকাবে না।
6. **ইনভয়েসে সব বদলানো যাবে:** দাম, পরিমাণ, আইটেম।
7. **নম্বর:** `QT-2612-00001` (বছর-মাস-৫ অঙ্কের ক্রমিক), শাখাভিত্তিক।

---

## ৬. যাচাইয়ের সময় পাওয়া পুরনো ভুল (Sales Order; এখনো ঠিক করা হয়নি)

1. `config/route_permissions.php`-এ `POST invoice/order/store` ভুলভাবে `labour.invoice.create`-এর সঙ্গে জোড়া। হওয়ার কথা অর্ডারের নিজের অনুমতি।
2. Trading ইনভয়েস **Edit** (`apiTradingSalesInvoiceUpdate`, `TradingSalesController.php:1334`) করলে `salesOrderLineError` চলে না। তাই Edit করে অর্ডারের দাম আর পরিমাণের সীমা পেরোনো যায়।
3. Electronics/Tiles-এর বিক্রয় store (`SalesService.php:43, 145`) `order_no` কোনো যাচাই ছাড়াই সেভ করে।
4. `orders.order_number` পুরো সিস্টেমে unique, শাখা বা কোম্পানি অনুযায়ী নয় (`SalesOrderController.php:1929, 2095`)। ফলে একই ডাটাবেসের দুই কোম্পানি একই নম্বর ব্যবহার করতে পারে না।

---

## ৭. মনে রাখার নিয়ম (এই প্রকল্পের)
- DB বদল raw SQL দিয়ে, আর প্রতিটি SQL ফাইল প্যাচ কমান্ড `AddUnitTypeToBuildingUnits`-এও যাবে। কমান্ড বারবার চালানো নিরাপদ হতে হবে।
- নতুন প্রিন্ট কাগজ যোগ হবে দুই জায়গায় (React ক্যাটালগ + DB টেমপ্লেট)।
- নতুন দৃশ্যমান লেখা `t()` দিয়ে; `src/locales/en` আর `bn` দুটোতেই।
- স্ক্রিন বদলালে `public/help/`-এর topic-ও বদলাতে হবে।
- লাইভ ডাটা কখনো মোছা যাবে না; বাতিল করা হবে status দিয়ে। ব্যতিক্রম: Rejected বা Expired কোটেশন (আর তার লাইন) স্থায়ীভাবে ডিলিট করা যায়; ইনভয়েস হয়ে যাওয়া কোটেশন ডিলিট করা যায় না।
- একাধিক কোম্পানির ডাটাবেসে `company_id` সবসময় লগইন করা ব্যবহারকারী থেকে বসাতে হবে, কলামের ডিফল্টের উপর নয়।
