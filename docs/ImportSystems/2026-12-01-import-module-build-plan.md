# আমদানি মডিউল — বিল্ড প্লান

**তারিখ:** ১ ডিসেম্বর ২০২৬
**অবস্থা:** খসড়া, বাস্তবায়নের জন্য প্রস্তুত নয় — Phase 0-এর উত্তর আগে দরকার
**কোড লেখা হয়েছে:** না

| নথি | ভূমিকা |
|---|---|
| [2026-11-14-foreign-import-module-design.md](../specs/2026-11-14-foreign-import-module-design.md) | **মূল ডিজাইন** — ডেটা মডেল, স্ক্রিন, স্ট্যাটাস, পোস্টিং নীতি |
| [IMPORTER_SOFTWARE_PLAN_BN.md](../../ImportSystems/IMPORTER_SOFTWARE_PLAN_BN.md) | বিস্তৃত ব্যবসায়িক পরিকল্পনা, landed cost-এর সংখ্যাগত উদাহরণ |
| এই ফাইল | কোন ধাপে কোন ফাইল/endpoint, কীভাবে যাচাই — কাজের ক্রম |

---

## ১. যাচাই করা বাস্তবতা (এই রিপো)

- React অ্যাপে Trade Import-এর কোনো রুট, মেনু, স্ক্রিন বা API endpoint নেই। `inv_purchase_import` / `inv_sales_import` হলো **Excel আপলোড**, আমদানি ব্যবসা নয়।
- এই রিপোতে **ব্যাকএন্ড নেই**; API আলাদা Laravel রিপো (`cashbook_api`)। সব endpoint `src/components/services/apiRoutes.tsx`-এ `${API_BASE_URL}/...` রূপে যোগ হবে।
- স্টক ও হিসাব ইতিমধ্যে purchase invoice/voucher-এ চলে (`inventory_details`, FIFO, stock report, product ledger)। **আলাদা স্টক টেবিল বানানো যাবে না।**
- নতুন স্ক্রিন যোগ করার নিয়ম (এই রিপোর প্রচলিত পথ):
  `appRoutes.tsx` → `App.tsx` (RequirePermission) → `Sidebar/index.tsx` (`SIDEBAR_MENUS` + রেন্ডার ব্লক) → `menuRoutes.ts` → `menuPermissions.ts` → `Header/globalSearchItems.ts` → `help/helpTopicForPath.ts` → `public/help/*.json` + `index.json` → `docs/help-coverage.md`।
- পরীক্ষার ফ্রেমওয়ার্ক নেই; চেকগুলো সাধারণ Node স্ক্রিপ্ট (`scripts/check-help.mjs`, `scripts/check-i18n.mjs`)। নতুন হিসাবের চেকও একই ধরনের হবে।
- নতুন দৃশ্যমান লেখা `t()` দিয়ে, `src/locales/en/common.json` (বাধ্যতামূলক) ও `public/locales/bn/common.json`-এ key; `npm run i18n:check`।

---

## ২. Phase 0 — সিদ্ধান্ত (কোডের আগে)

ডিজাইনের §৯ থেকে; প্রতিটির একটি প্রস্তাবিত ডিফল্ট দেওয়া আছে, মালিকের উত্তর চূড়ান্ত।

| # | সিদ্ধান্ত | প্রস্তাবিত ডিফল্ট | না থাকলে আটকায় |
|---|---|---|---|
| ১ | স্টক কখন বাড়বে? | ক্লিয়ারেন্সের পরে **Post**-এ | Phase 2 |
| ২ | Landed cost-এ কী যোগ হবে? | freight, insurance, duty, clearing, transport; `import_vat` ও `ait` বাদ | Phase 2 |
| ৩ | ভাগের ভিত্তি | ডিফল্ট **value**, প্রতি খরচে override | Phase 2 |
| ৪ | LC কত গভীর? | শুধু নম্বর/ব্যাংক/তারিখ/মার্জিন (ফেজ ৩-এ পেমেন্ট) | Phase 3 |
| ৫ | এক LC-তে একাধিক শিপমেন্ট? | হ্যাঁ, এক ফাইলে একাধিক shipment row | ডেটা মডেল |
| ৬ | মুদ্রা | আপাতত USD, কোডে মুদ্রা-নিরপেক্ষ | Phase 1 |
| ৭ | API রিপোতে অ্যাক্সেস | Phase 1-এর আগে নিশ্চিত করতে হবে | সব |
| ৮ | (নতুন) কোন purchase form-এ Post হবে? | শাখার নিজের purchase workflow (`PurchaseIndex` যেটা বাছে) | Phase 2 |
| ৯ | (নতুন) Import মেনু কি সবার জন্য? | Branch Setup-এ একটি সুইচ (`import_module`), ডিফল্ট বন্ধ | Phase 1 |

---

## ৩. Phase 1 — ভিত্তি (পোস্টিং ছাড়া)

**ফলাফল:** আমদানি ফাইল লেখা, আইটেম ও খরচ যোগ করা, তালিকা দেখা — কোনো ভাউচার/স্টক নড়বে না।

### ৩.১ API (আলাদা রিপো)

টেবিল (ডিজাইনের §৪ অনুযায়ী):

```text
import_files        import_file_items      import_costs        import_file_events
```

- সব টেবিলে `company_id`, `branch_id`; ফাইলে `file_no` ইউনিক (per branch/company)।
- `import_file_items`-এ তিনটা সংখ্যা একসাথে: `amount_foreign`, `fx_rate`, `amount_bdt` — কখনো পরে রেট দিয়ে ফের-হিসাব নয়।
- `import_file_events`: কে/কখন কী বদলাল।

Endpoints (নাম প্রস্তাব; চূড়ান্ত নাম API-রীতি দেখে):

| Method | Path | কাজ |
|---|---|---|
| GET | `/import/files` | তালিকা (status, branch, date filter) |
| POST | `/import/files` | নতুন ফাইল |
| GET | `/import/files/{id}` | ফাইল + items + costs + events |
| PUT | `/import/files/{id}` | হেডার আপডেট |
| POST | `/import/files/{id}/items` | আইটেম যোগ/আপডেট (batch) |
| POST | `/import/files/{id}/costs` | খরচ যোগ/আপডেট |
| POST | `/import/files/{id}/close` | ফাইল বন্ধ (Post পরে) |

- প্রতি endpoint-এ permission check; `company_id`/`branch_id` স্কোপ বাধ্যতামূলক।
- ভ্যালিডেশন: `qty > 0`, currency থাকলে `fx_rate > 0`, `amount_bdt = amount_foreign × fx_rate` (২ দশমিক)।

### ৩.২ React — ফাইল তালিকা

| ফাইল | কাজ |
|---|---|
| `src/components/services/appRoutes.tsx` | `import_file_list`, `import_file_edit`, `import_register`, `import_landed_cost` |
| `src/components/services/apiRoutes.tsx` | উপরের endpoint-গুলোর ধ্রুবক |
| `src/components/modules/import/importTypes.ts` | টাইপ (ফাইল, আইটেম, খরচ, স্ট্যাটাস) |
| `src/components/modules/import/importSlice.tsx` | thunk + state (orders/`ordersSlice.tsx`-এর ছাঁচ) |
| `src/components/modules/import/ImportFiles.tsx` | তালিকা, status/date filter, খোলার লিংক |
| `src/components/modules/import/ImportFile.tsx` | হেডার + ট্যাব (Items · Costs · Timeline) |
| `src/components/modules/import/ImportItemsTab.tsx` | আইটেম গ্রিড (product, hs_code, qty, unit_price, fx_rate) |
| `src/components/modules/import/ImportCostsTab.tsx` | খরচ (cost_type, amount, allocation) |
| `src/App.tsx` | `<RequirePermission anyOf={['import.file.view']}>` দিয়ে রুট |

### ৩.৩ মেনু, সার্চ, অনুমতি

| ফাইল | পরিবর্তন |
|---|---|
| `Sidebar/index.tsx` | `SIDEBAR_MENUS`-এ নতুন `import` গ্রুপ + রেন্ডার ব্লক |
| `Sidebar/menuRoutes.ts` | `'import': [routes.import_file_list, routes.import_register, …]` |
| `Sidebar/menuPermissions.ts` | `'import': ['import.file.view', 'import.report']` |
| `Header/globalSearchItems.ts` | দুটো এন্ট্রি (File List, Register) |
| `help/helpTopicForPath.ts` | `/import/file` → `import-files`, `/import/file/:id` → `import-file`, রিপোর্ট দুটো |

অনুমতি: `import.file.view`, `import.file.create`, `import.file.edit`, `import.cost.edit`, `import.report`।
(পোস্টিং-এর অনুমতি Phase 2-এ: `import.stock.post`।)

### ৩.৪ হেল্প ও অনুবাদ

- `public/help/import.json` (নতুন) + `public/help/index.json`-এ module entry (id `import`, topics)।
- `docs/help-coverage.md`-এ প্রতিটি নতুন রুটের সারি।
- `npm run help:check` — নতুন মেনু-আইডির প্রতিটি রুট/টপিক না থাকলে ফেল করবে।
- নতুন লেবেল `t()`-এ; `src/locales/en/common.json` + `public/locales/bn/common.json`; `npm run i18n:check`।

### ৩.৫ Phase 1 শেষ হওয়ার শর্ত

- ফাইল তৈরি/এডিট হয়, আইটেম ও খরচের যোগফল মেলে, রিলোডে একই ডেটা।
- ফাইল ছাড়া আইটেম/খরচ সেভ হয় না; ভুল `company_id`/`branch_id`-তে অ্যাক্সেস নেই।
- `help:check` ও `i18n:check` পাস; `npm run build` পাস।
- কোনো purchase voucher, stock বা ledger এন্ট্রি তৈরি হয় **না**।

---

## ৪. Phase 2 — Landed Cost ও Post

**ফলাফল:** ফাইল Post করলে বিদ্যমান পদ্ধতিতে purchase voucher + স্টক, ফাইলে `import_file_id`।

### ৪.১ হিসাবের ইঞ্জিন (খাঁটি ফাংশন)

`src/components/modules/import/landedCost.ts`:

```text
allocateCost(cost, items, basis) → per-item share[]
basis: 'value' | 'qty' | 'weight'
নিয়ম: ২ দশমিকে round; ভাগশেষ শেষ আইটেমে; qty 0 হলে সেই আইটেম বাদ
```

- ভিত্তির স্ন্যাপশট (ওজন/মূল্য/হার) ফাইলে সংরক্ষিত থাকবে।

### ৪.২ চেক স্ক্রিপ্ট

- `scripts/check-landed-cost.mjs` (কোনো প্যাকেজ ছাড়া Node):
  - ভাগের যোগফল = খরচের মোট
  - ভাগশেষ শেষ লাইনে, কোথাও ১ পয়সাও হারায় না
  - `qty = 0`, খালি আইটেম, নেগেটিভ খরচে আটকায়
- `package.json`-এ `"landed:check": "node scripts/check-landed-cost.mjs"`।

### ৪.৩ Post-এর প্রবাহ

1. স্ক্রিনে **প্রিভিউ**: কোন purchase voucher, কোন হেডে কত, স্টক কোন গুদামে।
2. `POST /import/files/{id}/post` → API একটি DB transaction-এ:
   - purchase voucher (শাখার নিজের workflow অনুযায়ী) তৈরি
   - প্রতিটি আইটেমে `landed_unit_cost_bdt`
   - `import_file_id` রেফারেন্স
   - `import_file_events`-এ `posted`
3. দুবার Post → দ্বিতীয়বার 409/আটকাবে (ফাইলে `posted_at` + unique)।
4. `unpost` শুধু অনুমতিসহ; reversal/adjustment, edit নয়।

**API-তে দরকার:** purchase master-এ nullable `import_file_id`; শাখার purchase workflow বোঝার জন্য ফাইলে `purchase_workflow` (অথবা branch থেকে নির্ধারণ); year-closing lock check।

### ৪.৪ Phase 2 শেষ হওয়ার শর্ত

- ফাইলের মোট খরচ = তৈরি voucher-এর মোট; প্রতি line ফাইলে ফিরে যায়।
- Post-এর আগে/পরে stock ও ledger মেলে (ডিজাইনের §১১)।
- `landed:check`, `help:check`, `i18n:check`, `build` পাস।
- ডাবল Post, বছর বন্ধ থাকা অবস্থায় Post — দুটোই আটকায়।

---

## ৫. Phase 3 — LC ও ব্যাংক

- LC তথ্য (নম্বর, ব্যাংক, তারিখ, মার্জিন %) ফাইলে; পেমেন্ট/ব্যাংক চার্জের ভাউচার বিদ্যমান voucher ইঞ্জিনে।
- ফাইলের due = invoice value − payments।
- নতুন অনুমতি: `import.payment.manage`।
- শর্ত: Phase 0-এর ৪ নম্বরের উত্তর।

## ৬. Phase 4 — রিপোর্ট

| রিপোর্ট | রুট | ভিত্তি |
|---|---|---|
| Import Register | `/import/report/register` | `import_files` |
| Landed Cost Sheet | `/import/report/landed-cost` | `import_file_items` + `import_costs` |
| File-wise Due | `/import/report/due` | invoice − payments |

প্রথম দুটি generic report engine-এ সম্ভব; না হলে `src/components/modules/reports/`-এ নিজস্ব স্ক্রিন।

---

## ৭. কাজের ক্রম (এক নজরে)

```text
Phase 0  সিদ্ধান্ত  ──────────────►  (মালিকের উত্তর)
Phase 1  API ৪ টেবিল + CRUD
         React তালিকা/ফাইল/আইটেম/খরচ
         মেনু + সার্চ + হেল্প + অনুবাদ + চেক
Phase 2  landedCost.ts + check script
         Post preview + API post + purchase voucher
Phase 3  LC + payment voucher + due
Phase 4  রিপোর্ট ৩টি
```

প্রতিটি Phase আলাদা শাখায়, শেষে `help:check` + `i18n:check` + `build`; Phase 2-এর পর `landed:check`।

---

## ৮. ঝুঁকি ও ফাঁদ

| ঝুঁকি | প্রতিকার |
|---|---|
| স্টক দুই জায়গায় ভাগ হয়ে যাওয়া | import-এর নিজের stock টেবিল নয়; purchase voucher-ই একমাত্র পথ |
| ভিন্ন purchase form-এর payload | Post server-side; শাখার workflow ফাইলে/সেটিংসে সংরক্ষিত |
| FX রেট পরে বদলে পুরনো ফাইল নড়ে যাওয়া | `amount_foreign`, `fx_rate`, `amount_bdt` স্ন্যাপশট |
| ভাগশেষে ১ পয়সার ফারাক | শেষ লাইনে residual + chек স্ক্রিপ্ট |
| API রিপোতে অ্যাক্সেস না থাকা | Phase 1 শুরুর আগেই নিশ্চিত করা |
| হেল্প/কভারেজ ভুলে যাওয়া | নতুন রুটের সারি + `help:check` বাধ্যতামূলক |
| মেনু সবার জন্য খুলে যাওয়া | Branch Setup সুইচ (`import_module`), ডিফল্ট বন্ধ |

---

## ৯. প্রথম দিনের কাজ (Phase 1 শুরু)

1. Phase 0-এর ৯টি উত্তর লিখিতভাবে নেওয়া।
2. API রিপোতে `import_files` মাইগ্রেশন + list/create/show endpoint।
3. React-এ `importTypes.ts`, `importSlice.tsx`, `ImportFiles.tsx` — শুধু তালিকা ও নতুন ফাইল।
4. `appRoutes` + `App.tsx` রুট + Sidebar-এর `import` গ্রুপ।
5. `public/help/import.json` + `index.json` + `help-coverage.md` সারি; `help:check`।
6. `t()` key + en/bn অনুবাদ; `i18n:check`।
7. `npm run build`।
