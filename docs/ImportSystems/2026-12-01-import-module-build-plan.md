# Import Management System: বিল্ড প্লান (সংস্করণ ৩)

**তারিখ:** ১ ডিসেম্বর ২০২৬ (সংস্করণ ২ ও ৩: ২ ডিসেম্বর ২০২৬)
**অবস্থা:** Phase ১–৫ **তৈরি ও যাচাই করা** হয়েছে, দুই রিপোতেই। দুই দফা ব্রাউজার যাচাই হয়েছে, আর তাতে পাওয়া ভুল ঠিক করা হয়েছে। Phase ৬ (মোবাইল) করা হয়নি। কোড এখনো commit হয়নি।
**কাজের সময় বদলানো সিদ্ধান্ত:** §০-এ লেখা আছে। নিচের §১–§১০ মূল পরিকল্পনা; §০-এর সাথে না মিললে **§০-এর কথাই চূড়ান্ত**।

| নথি | ভূমিকা |
|---|---|
| [2026-11-14-foreign-import-module-design.md](../ImportManagment/specs/2026-11-14-foreign-import-module-design.md) | মূল নীতি: পোস্টিং, landed cost ভাগ, FX, কাকে ক্রেডিট |
| [IMPORTER_SOFTWARE_PLAN_BN.md](IMPORTER_SOFTWARE_PLAN_BN.md) | ব্যবসায়িক পটভূমি, landed cost-এর সংখ্যাগত উদাহরণ |
| **এই ফাইল** | কী বানানো হবে, কোন ক্রমে, কোন ফাইলে, আর কীভাবে যাচাই হবে। ডিজাইনের সাথে না মিললে **এই ফাইলের কথাই চূড়ান্ত** |
| [Amdani-Hatboi_Import-Hand-Note.docx](Amdani-Hatboi_Import-Hand-Note.docx) | **আমদানি হাতবই** — ব্যবহারকারীর জন্য ধাপে ধাপে নির্দেশিকা (Word, ২৫ পাতা, চূড়ান্ত সংস্করণ ১.২, ২০টি স্ক্রিনের ছবিসহ; বাংলা NikoshBAN, ইংরেজি Calibri)। মডিউলে কিছু বদলালে এটাও হালনাগাদ করতে হবে |

---

## ০. বাস্তবায়নের অবস্থা ও চূড়ান্ত সিদ্ধান্ত (২ ডিসেম্বর ২০২৬)

### ০.১ কী তৈরি হয়েছে

| Phase | যা তৈরি হয়েছে | যাচাই |
|---|---|---|
| ১ | ফাইলের তালিকা, ফাইল স্ক্রিন (Overview, Items, Costs, Timeline), সারাংশ প্যানেল, clone, অনুমানের landed cost, `landed:check` | API-তে ২৫টি পরীক্ষা, ব্রাউজারে ৯টি ধাপ |
| ২ | শিপমেন্ট (পাওয়া, কম ও নষ্ট মাল), কাগজ আপলোড ও চেকলিস্ট, HS Code, ডিউটির অনুমান, ড্যাশবোর্ড, Excel থেকে paste | API-তে ৪৩টি পরীক্ষা |
| ৩ | Import Settings (হেড নিজে তৈরি হয়), Post প্রিভিউ, Post, late cost, Unpost, Close, বিক্রয়মূল্য হালনাগাদ | Trial Balance মিলেছে, Clearing শূন্য হয়েছে |
| ৪ | LC margin, LC/TT পেমেন্ট, margin সমন্বয়, ব্যাংক চার্জ, বিনিময় হারের লাভ-ক্ষতি, বাকি টাকা, usance-এর সতর্কতা | প্রতিটি voucher-এর দুই দিক সমান; পেমেন্ট Bank Book আর Cash Book-এ দেখা যায় |
| ৫ | ৭টি রিপোর্ট (প্রিন্ট ও Excel), Landed Cost Sheet | API-তে ৭৭টি পরীক্ষা |

**কোড কোথায়:**
- **API:** `app/Http/Controllers/Import/`, `app/Services/Import/`, `database/sql/2026_12_0[2-6]_import*.sql`, আর patch command-এর `runImportSchema()`।
- **React:** `src/components/modules/import/`।

**পরীক্ষার ডেটা:** স্থানীয় DB `nibirnirmandb`, শাখা ৭, ফাইল `IMP-26-08-0001` থেকে `0012`। মালিকের নির্দেশে কোনো পরীক্ষার ডেটা মোছা হয়নি।

### ০.২ কাজের সময় নেওয়া চূড়ান্ত সিদ্ধান্ত (§২.২ আর §৪–§৬-এর জায়গায়)

| বিষয় | চূড়ান্ত সিদ্ধান্ত |
|---|---|
| ফাইল নম্বর | `IMP-YY-MM-NNNN`, যেমন `IMP-26-08-0003`। মাস নেওয়া হয় **Day Close-এর তারিখ** থেকে। ক্রম প্রতি কোম্পানিতে প্রতি মাসে ০০০১ থেকে শুরু হয়। কোনো নম্বর একবার দেওয়া হলে আর কখনো ফিরে আসে না (`import_file_counters_monthly`)। পুরোনো `IMP-26-0001`–`0008` নম্বর `IMP-26-08-0001`–`0008` করা হয়েছে |
| তারিখ দেখানো | Branch Settings → Feature Controls → **তারিখ ও সংখ্যার ধরন** সেকশন (৮টি আকার, ডিফল্ট `dd/mm/yyyy`)। **পুরো অ্যাপ** এই সেটিং মানে, এটাই একমাত্র অ্যাপ-জোড়া পরিবর্তন। ডেটার ভেতরে তারিখ `Y-m-d` থাকে |
| দশমিক | সব টাকা, পরিমাণ আর ইউনিট-দাম দেখায় Branch Settings → Feature Controls → **Decimal Places** মেনে (ঘরটি ২ ডিসেম্বর ২০২৬-এ Invoice Setup থেকে এখানে সরানো হয়েছে)। ব্যতিক্রম: বিনিময় হার (সর্বোচ্চ ৪ ঘর) আর শতাংশ বা দিনের সংখ্যা। হিসাব আর সংরক্ষণ ২ দশমিকে |
| বিনিময় হার | **এক ফাইলে একটাই হার।** আইটেমের নিজস্ব হার নেই। Post-এর আগে ফাইলের হার বদলালে সব আইটেম আর বিদেশি মুদ্রার খরচের দাম নতুন হারে বদলে যায় |
| সাপ্লায়ার ও C&F | রাখা হয় হিসাবের হেড (coa4) id দিয়ে, অ্যাপের সাধারণ purchase-এর মতো |
| স্টকের হিসাব | আলাদা Inventory হেড নেই। Post-এ পুরো landed মূল্যে **Dr Purchase (৩৫)**, আর FIFO layer-এর দাম বসে landed unit cost-এ। ভাগশেষ শেষ ইউনিটে যায়, তাই purchase-এর লাইন আর layer-এর যোগফল পয়সা পর্যন্ত মোটের সমান |
| Post-এর voucher | purchase voucher (prefix ৯): Dr ৩৫ / Cr সাপ্লায়ার (মালের দাম) / Cr Import Cost Clearing। প্রতিটি আসল খরচের জন্য একটি journal (prefix ৫)। শেষে Clearing শূন্য না হলে পুরো Post বাতিল হয়। নতুন কোনো voucher prefix নেই |
| Post হওয়া ফাইলের landed মূল্য | শুধু **আসল** খরচ ধরা হয়। যে অনুমান Post হয়নি, সেটা আর যোগ হয় না |
| Late cost | একটি journal: Dr ৩৫ / Cr খরচ যাকে দিতে হবে। সাথে এখনো স্টকে থাকা মালের layer-এর দাম বাড়ে। ফলে বিক্রি হয়ে যাওয়া অংশ নিজে থেকেই লাভ-ক্ষতিতে যায়, আলাদা COGS হেড লাগে না |
| পেমেন্ট | "Advance to Supplier" হেড নেই, পেমেন্ট সরাসরি সাপ্লায়ারের হিসাবে যায়। সাপ্লায়ার সবসময় ফাইলের হারে থাকে, আর পেমেন্টের দিনের হারের সাথে পার্থক্য যায় Exchange Gain/Loss হেডে। ব্যাংক বা ক্যাশ থেকে দেওয়া পেমেন্ট voucher-এর prefix ২ (Bank Book আর Cash Book-এ দেখা যায়), margin সমন্বয়ের prefix ৫ (journal)। Unpost করলে পেমেন্ট বাতিল হয় না |
| Voucher-এ বাধা | Import ফাইলের voucher সাধারণ voucher স্ক্রিন থেকে এডিট, মোছা বা Recycle Bin থেকে ফেরত আনা যায় না (`ImportVoucherGuard`, ৪ জায়গায় যোগ করা, মালিকের অনুমোদনে) |
| Status | শিপমেন্টের তারিখ থাকলে Shipped-এর আগে, আর সব শিপমেন্ট পৌঁছালে Arrived-এর আগে ফেরানো যায় না। অন্য যেকোনো পেছনে ফেরানোয় কারণ লিখতে হয়। শিপমেন্ট সেভ করলে status নিজে এগোয় |
| দিনের হিসাব | সতর্কতা, LC-র মেয়াদ, বাকির দিন, lead time আর পেমেন্টের তারিখ, সবই হিসাব হয় **Day Close-এর তারিখ** থেকে, কম্পিউটারের ঘড়ি থেকে নয় |
| প্রিন্ট | অ্যাপের print designer ব্যবহার হয় না। Import-এর নিজের প্রিন্টযোগ্য শিট আছে (Landed Cost Sheet landscape-এ, কোম্পানির প্যাডসহ) |
| মেনুর সুইচ | Branch Setup → Feature Controls → **Import Module?** (meta `import_module`)। মেনু দেখায় **যে শাখায় ব্যবহারকারী এখন কাজ করছেন** তার সুইচ দেখে, আর ব্যবহারকারীর Import-এর অনুমতি থাকলে। business type দিয়ে মেনু চালুর প্রস্তাব মালিক বাদ দিয়েছেন (২ ডিসেম্বর ২০২৬); "Import Business" নামে কোনো business type যোগ হয়নি |
| চেহারা | ফাইলের ট্যাবগুলো অ্যাপের pill-আকারের ট্যাব (`TAB_BAR` আর `tabPill`), আইকনসহ |
| বাদ দেওয়া | `product_items`-এ `hs_code` কলাম যোগ হয়নি। আগে কোনো পণ্যে যে HS code ব্যবহার হয়েছিল, সেটাই প্রস্তাব করা হয়। global search-এ Import নেই |

### ০.৩ কাজের সীমা (মালিকের নিয়ম)

- কাজ হবে **শুধু Import Management System নিয়ে**। অন্য কোনো মডিউলের আচরণ বদলাবে না।
- পুরোনো ফাইলে শুধু নিবন্ধনের নতুন লাইন যোগ হবে: মেনু, রুট, অনুবাদ, হেল্প, Branch Setup-এর টগল, voucher-এ বাধার ৪টি লাইন।
- **ব্যতিক্রম, মালিকের নির্দেশে:** (ক) তারিখের ধরন পুরো অ্যাপে; (খ) voucher প্রিন্টের ভুল; (গ) Decimal Places-এর জায়গা বদল (§০.৪)।
- পরীক্ষায় **কিছুই মোছা হবে না**: ডেটা, ব্যবহারকারী বা ফাইল কিছুই নয়।
- commit বা push শুধু মালিক বললে।

### ০.৪ কাজের সময় অন্য মডিউলে যা করা হয়েছে

| কাজ | অবস্থা |
|---|---|
| তারিখের ধরন-সেটিং (পুরো অ্যাপে প্রায় ৯৫টি ফাইল) | তৈরি |
| সার্ভারের পাঠানো `dd/mm/yyyy` তারিখ (Cash Book, Bank Book, Ledger, অর্ডার, কিস্তি, Recycle Bin, Day Close ইত্যাদি, ৪১টি ফাইল) | তৈরি। শুধু দেখানো বদলেছে; ডিফল্টে লেখা হুবহু আগের মতো |
| মাস-আগে পড়ার পুরোনো ভুল (`02/12/2026` দেখাত ১২ ফেব্রুয়ারি, আর ১২-র বেশি দিনে Invalid): Product Profit Loss, Ledger প্রিন্ট, print designer-এর তারিখের ঘর | ঠিক করা হয়েছে |
| Purchase এডিট স্ক্রিনে সার্ভারের আসল বার্তা দেখানো ("status code 403"-এর বদলে) | তৈরি (construction, electronics আর trading purchase) |
| একাধিক লাইনের voucher-এর প্রিন্ট: সব ডেবিট লাইন দেখায়, আর ব্যাংক থেকে দেওয়া হলে শিরোনাম "BANK" | ঠিক করা হয়েছে। এক লাইনের Cash voucher-এর কাগজ হুবহু আগের মতো (ব্রাউজারে মিলিয়ে দেখা হয়েছে)। শিরোনাম সব ভাষায় ইংরেজি রাখা হয়েছে |
| Branch Settings-এর **Decimal Places** ঘর Invoice Setup থেকে Feature Controls-এর "তারিখ ও সংখ্যার ধরন" সেকশনে সরানো | করা হয়েছে। ঘর, মান আর সেভ আগের মতোই; শুধু জায়গা বদলেছে। Branch Settings-এর হেল্পও হালনাগাদ |

### ০.৫ যা খোলা আছে

- **Phase ৬ (মোবাইল):** করা হয়নি।
- **পুরোনো voucher-এর নোটে পুরোনো ফাইল নম্বর:** শুধু পরীক্ষার ডেটায় আছে। voucher-এর লেখা বদলানো হয় না, তাই রেখে দেওয়া হয়েছে।
- **commit-এ বাদ রাখতে হবে:** API-র মূল ফোল্ডারে থাকা `zz_import_phase3_check.php`। এটা পরীক্ষার স্ক্রিপ্ট।
- **অন্য মডিউলের পুরোনো আচরণ, যেটা চোখে পড়েছে কিন্তু হাত দেওয়া হয়নি (মালিকের সিদ্ধান্ত লাগবে):**
  - voucher-এর ভেতরে একাধিক অংশ থাকলে (১৬টি voucher) প্রিন্ট শুধু প্রথম অংশ দেখায়।
  - বিনিময় হারের লাভসহ ক্যাশ পেমেন্টের কাগজে মোট দেখায় ডেবিটের যোগফল, ক্যাশ থেকে যা গেছে তা নয়।
  - Unit Sale Payment List-এ পেমেন্টের তারিখ UTC হিসেবে আসে। কম্পিউটার বাংলাদেশ সময়ে না থাকলে আগের দিন দেখাতে পারে।

---

## ১. লক্ষ্য: "আধুনিক" বলতে এখানে কী বোঝানো হচ্ছে

এখন আমদানিকারক তাঁর ফাইলটা Excel, ইমেইল আর ফোনে ছড়িয়ে রাখেন। এই মডিউল সেই কাজটা এক জায়গায় আনবে। সাতটি গুণ থাকতে হবে:

1. **এক ফাইল, এক স্ক্রিন।** PI, LC, শিপমেন্ট, খরচ, কাগজ, পেমেন্ট আর ইতিহাস একটা ফাইলের ভেতরে ট্যাবে থাকবে। অন্য মেনুতে যেতে হবে না।
2. **আগেই দাম জানা।** PI আসার দিনই আনুমানিক landed cost আর প্রতি ইউনিটের দাম দেখা যাবে, যাতে বিক্রয়মূল্য আগে ঠিক করা যায়। পরে আসল খরচ বসলে অনুমান আর আসলের পার্থক্যও দেখা যাবে।
3. **সিস্টেম নিজে মনে করিয়ে দেবে।** LC-র মেয়াদ, শেষ শিপমেন্টের তারিখ, ETA, বন্দরের free time আর usance পেমেন্টের তারিখ একটা ড্যাশবোর্ডে সতর্কতা হিসেবে আসবে।
4. **কাগজ সিস্টেমেই থাকবে।** PI, LC কপি, BL, Commercial Invoice, Packing List আর Bill of Entry ফাইলে আপলোড করা যাবে। প্রতিটি ধাপে কোন কাগজ বাকি আছে, তার চেকলিস্ট থাকবে।
5. **হিসাব নিজে থেকে মিলবে।** Post চাপলে বিদ্যমান purchase voucher আর journal তৈরি হবে। স্টক FIFO-তে landed cost-এ ঢুকবে। Import Cost Clearing হেড শূন্য না হলে পুরো Post বাতিল হবে।
6. **সব কাজের হিসাব থাকবে।** কে কখন কী বদলাল, সেটা ফাইলের Timeline-এ দেখা যাবে।
7. **অভিজ্ঞতা থেকে শেখা।** কোন পণ্য কোন দামে কতবার আনা হয়েছে, কোন সাপ্লায়ার কত দিনে মাল পাঠায়, আর অনুমান কতটা মিলেছে, সেগুলো রিপোর্টে দেখা যাবে।

**যা ইচ্ছা করে বাদ রাখা হয়েছে:** নিজস্ব স্টক টেবিল, নতুন ভাউচার টাইপ বা prefix, আর স্বয়ংক্রিয় (cron) কাজ। কারণ §৯-এ লেখা আছে।

---

## ২. সিদ্ধান্ত

### ২.১ অনুমোদিত (Phase 0, ২ ডিসেম্বর ২০২৬)

| # | বিষয় | সিদ্ধান্ত |
|---|---|---|
| ১ | স্টক কখন বাড়বে | ক্লিয়ারেন্সের পরে **Post** চাপলে |
| ২ | Landed cost-এ যা যোগ হবে | freight, insurance, customs duty, clearing, transport, `lc_charge`। বাদ যাবে `import_vat`, `ait` আর সাধারণ `bank_charge` |
| ৩ | খরচ ভাগের ভিত্তি | ডিফল্ট **value**। প্রতিটি খরচে qty, weight বা direct বেছে নেওয়া যাবে |
| ৪ | LC কতটা বিস্তারিত | নম্বর, ব্যাংক, তারিখ আর মার্জিন। পেমেন্ট আসবে Phase 4-এ |
| ৫ | এক LC-তে একাধিক শিপমেন্ট | হ্যাঁ |
| ৬ | মুদ্রা | আপাতত USD। কোড কোনো নির্দিষ্ট মুদ্রার উপর নির্ভর করবে না |
| ৭ | API রিপোতে অ্যাক্সেস | আছে (`cashbook_api`) |
| ৮ | Post কোন purchase form-এ যাবে | শাখার নিজের purchase workflow-এ |
| ৯ | Import মেনু কারা দেখবে | Branch Setup-এর সুইচ `import_module` চালু থাকলেই। ডিফল্ট বন্ধ |

### ২.২ নতুন প্রস্তাব (সংস্করণ ২, অনুমোদন বাকি)

| # | বিষয় | প্রস্তাব | কারণ |
|---|---|---|---|
| ১০ | ফাইল নম্বর | নিজে থেকে তৈরি হবে `IMP-YY-MM-NNNN` আকারে, যেমন `IMP-26-11-0007` = ২৬ সাল, ১১ মাস, ০০০৭ নম্বর (মালিকের নির্দেশ, ২ ডিসেম্বর ২০২৬)। ক্রম প্রতি কোম্পানিতে প্রতি মাসে ০০০১ থেকে শুরু হবে। মাস ধরা হবে অ্যাপের লেনদেনের তারিখ (Day Close) থেকে, voucher-এর মতো। কোনো নম্বর একবার দেওয়া হলে আর কখনো ফিরে আসবে না। আগের `IMP-26-0001` আকারের নম্বর যেমন আছে তেমনই থাকবে। draft অবস্থায় হাতে নম্বর লেখা যাবে, তবে কোম্পানিতে ইউনিক থাকতে হবে | হাতে লিখলে নম্বর বাদ পড়ে বা দুবার বসে। কেউ PI নম্বর দিয়ে ফাইল চিনলে সেটা `pi_no`-তে খোঁজা যাবে |
| ১১ | বিদেশি সাপ্লায়ার কোথায় থাকবে | বিদ্যমান **Supplier party**-তে (`cust_party_infos`)। নতুন সাপ্লায়ার টেবিল হবে না | একজন party-র একটাই ব্যালান্স থাকে। আলাদা টেবিল বানালে দেনা দুই জায়গায় ভাগ হয়ে যাবে |
| ১২ | অনুমতি কারা পাবে | Owner, Super Administrator, Administrator ও Manager। Production-এর মতো patch একবারই grant করবে | পরে মালিক কোনো role থেকে অনুমতি সরালে পরের patch সেটা ফিরিয়ে দেবে না |
| ১৩ | Status কীভাবে বদলাবে | Phase 1-এ হাতে। Phase 2 থেকে শিপমেন্টের তারিখ দেখে নিজে বদলাবে (প্রথম শিপমেন্টে `shipped`, সব পৌঁছালে `arrived`)। হাতে বদলালে Timeline-এ লেখা থাকবে | শিপমেন্ট ট্যাব না থাকলে নিজে বদলানোর তথ্য থাকে না |
| ১৪ | ডিউটির অনুমান | HS Code master-এ শুল্কের হার (CD, RD, SD, VAT, AIT, AT) থাকবে। সেখান থেকে **শুধু অনুমান** হবে। আসল অঙ্ক Bill of Entry দেখে হাতে লেখা হবে | হার প্রতি বাজেটে বদলায়। ডিজাইনের নীতি "ডিউটি নিজে হিসাব নয়" ঠিক থাকে, কারণ আসল অঙ্ক সবসময় হাতে লেখা হয় |
| ১৫ | রুটের ধরন | রিপোর নিয়মে GET/POST: `import/file/list`, `details/{id}`, `store`, `update`। PUT ব্যবহার হবে না | Production সহ সব মডিউল এভাবেই চলে |
| ১৬ | ফাইল বন্ধ (Close) | Phase 3-এ, Post-এর পরে | Post না হওয়া ফাইল বন্ধ করার কোনো অর্থ নেই |

---

## ৩. ব্যবহারকারী কী দেখবে

### ৩.১ মেনু: Import

```text
Import
├── Dashboard          /import/dashboard        (Phase 2)
├── Import Files       /import/file             (Phase 1)
├── HS Codes           /import/hs-code          (Phase 2, import.setup)
├── Import Settings    /import/settings         (Phase 3, হিসাবের হেড)
└── Reports            /import/report/...       (Phase 5)
```

### ৩.২ Import File: মূল স্ক্রিন

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ IMP-26-0007 · ABC Trading Co. (China) · USD @ 121.50      [Clone] [Print] │
│ ● Draft ─ ● LC Open ─ ● Shipped ─ ○ Arrived ─ ○ Cleared ─ ○ Posted ─ ○ Closed│
│   02 Dec    05 Dec      19 Dec                                             │
├───────────────────────────────────────────────┬───────────────────────────┤
│ Overview │ Items │ Shipments │ Costs │ Documents│ সারাংশ                    │
│ Payments │ Timeline                           │ FOB        $12,400        │
│                                               │ BDT     ৳15,06,600        │
│  (ট্যাবের ভেতরের অংশ)                         │ খরচ (অনুমান) ৳2,10,000     │
│                                               │ খরচ (আসল)    ৳1,96,500     │
│                                               │ Landed     ৳17,03,100     │
│                                               │ ⚠ LC মেয়াদ: আর ১২ দিন    │
│                                               │ ⚠ কাগজ বাকি: Packing List │
└───────────────────────────────────────────────┴───────────────────────────┘
```

- **ধাপের লাইন:** প্রতিটি ধাপের নিচে সেই ধাপে পৌঁছানোর তারিখ (Timeline থেকে)।
- **সারাংশ প্যানেল:** যেকোনো ট্যাব খোলা থাকলেও দেখা যাবে। এখানেই অনুমান বনাম আসল খরচ, landed cost আর সতর্কতা।
- **Items:** গ্রিডে পণ্য, HS code, qty, unit, ওজন, বিদেশি দাম আর হার। পাশে প্রতি ইউনিটের landed cost (অনুমান বা আসল) আর **প্রস্তাবিত বিক্রয়মূল্য** (landed + মার্জিন %)। Excel থেকে paste বা আপলোড করা যাবে।
- **Costs:** প্রতিটি সারিতে `অনুমান` বা `আসল` লেখা থাকবে। আসল খরচ বসলে ওই ধরনের অনুমান বাদ যাবে, তবে তুলনার জন্য সংরক্ষিত থাকবে। সারিতে লেখা থাকবে কাকে দেনা (`credit_coa4_id`) আর ভাগের ভিত্তি।
- **Documents:** কাগজের ধরন, নম্বর, তারিখ, মেয়াদ আর ফাইল (PDF বা ছবি)। কোন ধাপে কোন কাগজ লাগে, তার চেকলিস্ট।
- **Clone:** আগের ফাইলের সাপ্লায়ার, আইটেম আর খরচের ধরন কপি করে নতুন draft খুলবে। একই সাপ্লায়ারের কাছ থেকে বারবার আমদানিতে সময় বাঁচবে।

### ৩.৩ Import Dashboard

- **টাইল:** চালু ফাইল · পথে থাকা মালের মূল্য · ৭ দিনে পৌঁছাবে · ১৫ দিনে LC-র মেয়াদ শেষ · demurrage-এর ঝুঁকি · বিদেশি দেনা।
- **পাইপলাইন:** কোন ধাপে কয়টা ফাইল আর কত টাকা। কলামে ক্লিক করলে তালিকা খুলবে।
- **সতর্কতা তালিকা:** তারিখ ধরে সাজানো, প্রতিটি সারিতে ক্লিক করলে সংশ্লিষ্ট ফাইল খুলবে।
- ⚠️ সতর্কতা **পেজ খোলার সময় হিসাব হবে**, cron দিয়ে নয়, কারণ এই সার্ভারে scheduler চলে না।

---

## ৪. ডেটা মডেল (API রিপো)

সব টেবিল `utf8mb4` হবে (বাংলা লেখার জন্য), প্রতিটিতে `company_id` আর `branch_id` থাকবে, আর টাকার প্রতিটি সারিতে তিনটি সংখ্যা: `amount_foreign`, `fx_rate`, `amount_bdt`। ডিজাইনের ৬টি টেবিলের সাথে নতুন ২টি টেবিল আর ১টি কলাম যোগ হবে।

| টেবিল | যা থাকে | Phase |
|---|---|---|
| `import_files` | `file_no`, `status`, `supplier_party_id`, দেশ, বন্দর, incoterm, মুদ্রা, `fx_rate`, PI (নম্বর ও তারিখ), LC (নম্বর, ব্যাংক, তারিখ, `lc_expiry_date`, `last_shipment_date`, মার্জিন %, `payment_terms`, `usance_days`), `clearing_agent_party_id`, `margin_percent` (বিক্রয়মূল্যের প্রস্তাবের জন্য), `posted_at`, `closed_at` | ১ |
| `import_file_items` | পণ্য, `hs_code`, qty, unit, `weight_per_unit`, বিদেশি দাম, তিন সংখ্যা, `landed_unit_cost_bdt`, `purchase_voucher_id` | ১ |
| `import_costs` | `cost_type`, `kind` (`estimate` বা `actual`), তিন সংখ্যা, `allocation`, `import_file_item_id` (direct হলে), `debit_coa4_id`, `credit_coa4_id`, `is_late`, `voucher_id` | ১ |
| `import_file_events` | ফাইল, সময়, কে করল, ঘটনা (`created`, `status_changed`, `item_changed`, `posted` …), আগের ও পরের মান (JSON) | ১ |
| `import_file_shipments` | BL বা AWB নম্বর, কন্টেইনার, শিপিং লাইন, শিপমেন্টের তারিখ, ETA, আগমনের তারিখ, `free_time_until` | ২ |
| `import_file_shipment_items` | শিপমেন্ট, আইটেম, `shipped_qty`, `received_qty`, `short_qty`, `damaged_qty` | ২ |
| **`import_file_documents`** (নতুন) | ফাইল, শিপমেন্ট (nullable), `doc_type`, নম্বর, তারিখ, `expiry_date`, ফাইলের পথ, মূল নাম, আকার, কে আপলোড করল | ২ |
| **`import_hs_codes`** (নতুন) | কোম্পানি, কোড, বিবরণ, CD, RD, SD, VAT, AIT, AT (%), `effective_from` | ২ |
| `product_items.hs_code` (কলাম) | পণ্যের ডিফল্ট HS code, যাতে আইটেম যোগ করলে নিজে বসে | ২ |
| purchase master-এ `import_file_id` (কলাম) | কোন voucher কোন ফাইল থেকে এসেছে | ৩ |
| `import_payments` | ফাইল, ধরন (`margin`, `lc_payment`, `tt`, `bank_charge`), বিদেশি অঙ্ক, `payment_rate`, BDT, `voucher_id` | ৪ |

**নিয়ম:**
- `file_no` কোম্পানিতে ইউনিক। `bl_no` প্রতি কোম্পানিতে ইউনিক।
- `posted_at`-এর উপর লক থাকবে, যাতে একই ফাইল দুবার Post না হয়।
- প্রতিটি আইটেমের মোট `shipped_qty` ফাইলের `qty`-র বেশি হতে পারবে না।
- আপলোড করা কাগজ `storage/app/import/{company}/{file}/`-এ থাকবে। শুধু PDF, JPG ও PNG, সর্বোচ্চ ১০ MB। কাগজ পড়ার আগে server অনুমতি আর স্কোপ দেখবে, সরাসরি পাবলিক লিংক থাকবে না।

**যেভাবে বসবে:** মাইগ্রেশন নয়। `AddUnitTypeToBuildingUnits`-এ নতুন `runImportSchema()` থাকবে, যেটা Production-এর মতো **নিজের আলাদা try ব্লকে** চলবে। সবখানে `CREATE TABLE IF NOT EXISTS` আর `hasColumn` দিয়ে আগে দেখা হবে, তাই বারবার চালালেও ক্ষতি নেই। সাথে `database/sql/2026_12_xx_import_module.sql` ফাইল। প্রতি Phase-এর টেবিল সেই Phase-এর patch-এ বসবে।

---

## ৫. অনুমতি ও দরজা

| অনুমতি | কাজ |
|---|---|
| `import.file.view` | তালিকা, ফাইল আর ড্যাশবোর্ড দেখা |
| `import.file.create` | নতুন ফাইল খোলা আর clone করা |
| `import.file.edit` | হেডার, আইটেম, শিপমেন্ট আর status বদলানো |
| `import.cost.edit` | খরচ যোগ করা ও বদলানো |
| `import.document.manage` | কাগজ আপলোড করা ও মুছে ফেলা |
| `import.stock.post` | Post (স্টক আর ভাউচার) |
| `import.stock.unpost` | Post বাতিল (§৬, Phase 3) |
| `import.payment.manage` | LC আর পেমেন্ট (Phase 4) |
| `import.report` | রিপোর্ট দেখা |
| `import.setup` | HS Code আর Import Settings |

**দুটো দরজা, দুটোই server-এ:** প্রতিটি রুটে (১) `denyUnlessPermitted(...)` আর (২) শাখার `meta(..., 'import_module') === '1'` পরীক্ষা হবে। ফাইল খোঁজা হবে `company_id` আর `whereIn('branch_id', branchScope(null))` দিয়ে। React-এ শুধু মেনু লুকালে হাতে বানানো request আটকানো যায় না।

---

## ৬. Phase অনুযায়ী কাজ

প্রতিটি Phase শেষে মডিউল নিজে থেকে ব্যবহারযোগ্য থাকবে। প্রতিটি Phase আলাদা শাখায় হবে, আর মালিক না বললে commit বা push হবে না।

### Phase 1: আমদানি ফাইল (Excel-এর জায়গা নেওয়া)

**ফলাফল:** ফাইল খোলা, আইটেম আর খরচ (অনুমান ও আসল) লেখা, এবং **প্রতি ইউনিটের আনুমানিক landed cost দেখা**। কোনো ভাউচার বা স্টক নড়বে না।

**API (`app/Http/Controllers/Import/ImportFileController.php`, Production controller-এর ছাঁচে):**

| রুট | কাজ |
|---|---|
| `GET import/file/list` | status, তারিখ, সাপ্লায়ার আর সার্চ (file/PI/LC নম্বর) দিয়ে খোঁজা |
| `GET import/file/details/{id}` | হেডার, আইটেম, খরচ আর events |
| `GET import/file/next-no` | পরের ফাইল নম্বর (শুধু দেখানোর জন্য; আসল নম্বর বসে save-এর সময়) |
| `POST import/file/store` | নতুন ফাইল (`idempotency_key` দিয়ে, যাতে দুবার চাপলে দুটো ফাইল না হয়) |
| `POST import/file/update` | হেডার |
| `POST import/file/items/{id}` | আইটেমের পুরো তালিকা নতুন করে লেখা (Post-এর আগে নিরাপদ) |
| `POST import/file/costs/{id}` | খরচের পুরো তালিকা নতুন করে লেখা |
| `POST import/file/status/{id}` | ধাপ বদলানো (`posted` আর `closed` ছাড়া) |
| `POST import/file/clone/{id}` | কপি করে নতুন draft |
| `POST import/file/destroy/{id}` | শুধু draft ফাইল মোছা যাবে |

`amount_bdt` server নিজে হিসাব করবে। client যে অঙ্ক পাঠায়, সেটা মানা হবে না। প্রতিটি পরিবর্তন `import_file_events`-এ লেখা হবে।

**হিসাবের ইঞ্জিন (Phase 1-এই, কারণ অনুমান দেখাতে এটা লাগবে):**
- `src/components/modules/import/landedCost.ts`: খাঁটি ফাংশন `allocateCost(cost, items, basis)`। ২ দশমিকে round হবে, ভাগশেষ যাবে শেষ আইটেমে, আর `qty = 0` হলে আইটেম বাদ যাবে।
- API-তে একই নিয়মের PHP সংস্করণ (`app/Services/Import/LandedCostAllocator.php`)। **Post-এর সময় server-এর হিসাবই চূড়ান্ত**। React-এরটা শুধু দেখানোর জন্য।
- `scripts/check-landed-cost.mjs` চালু হবে `npm run landed:check` দিয়ে। এটা দেখবে: ভাগের যোগফল খরচের মোটের সমান কিনা, ১ পয়সাও হারায় কিনা, আর qty 0, খালি তালিকা বা নেগেটিভ অঙ্কে আটকায় কিনা।

**React (`src/components/modules/import/`):**

| ফাইল | কাজ |
|---|---|
| `importTypes.ts` | টাইপ |
| `importSlice.tsx` | thunk আর state (তালিকা `[]` দিয়ে শুরু, পড়ার সময় `Array.isArray`) |
| `ImportFiles.tsx` | তালিকা: ফিল্টার, ধাপের রঙিন চিহ্ন, BDT মোট |
| `ImportFile.tsx` | হেডার, ধাপের লাইন, ট্যাব আর সারাংশ প্যানেল |
| `ImportItemsTab.tsx` / `ImportCostsTab.tsx` / `ImportTimelineTab.tsx` | ট্যাব |
| `ImportSummaryPanel.tsx` | অনুমান বনাম আসল, landed cost, প্রস্তাবিত বিক্রয়মূল্য |
| `landedCost.ts` | উপরের ইঞ্জিন |

**নতুন স্ক্রিনের নিয়মিত তালিকা:** `appRoutes.tsx`, `apiRoutes.tsx`, `App.tsx` (`RequirePermission`), `Sidebar/index.tsx` (`hasMenuPermission(permissions,'import')` আর `branch.import_module === '1'`), `menuRoutes.ts`, `menuPermissions.ts`, `globalSearchItems.ts`, `helpTopicForPath.ts`, `public/help/import.json` আর `index.json`, `docs/help-coverage.md`, `src/locales/en/` আর `public/locales/bn/`।

**Branch Setup:** "Feature Controls"-এ `Import Module?` টগল। এটা `metas` টেবিলে সারি হিসেবে থাকবে, `day_close_reminder`-এর মতো। API-র meta key তালিকাতেও যোগ হবে।

**Phase 1 শেষ হওয়ার শর্ত:**
- ফাইল তৈরি, এডিট, clone আর মোছা যায়, আর রিলোডের পরেও একই ডেটা থাকে।
- আইটেম আর খরচের মোট server আর স্ক্রিনে মেলে, আর অনুমানের প্রতি ইউনিট দাম `landed:check`-এর হিসাবের সাথে মেলে।
- অন্য শাখা বা কোম্পানির ফাইল id অনুমান করে খোলা যায় না, আর সুইচ বন্ধ শাখায় API 403 দেয়।
- `landed:check`, `help:check`, `i18n:check` আর `build` পাস করে (আসল exit code দেখে)।
- কোনো voucher, stock বা ledger সারি তৈরি **হয় না**।

### Phase 2: শিপমেন্ট, কাগজ, ড্যাশবোর্ড, HS Code

**ফলাফল:** মাল কোথায় আছে আর কোন কাগজ বাকি, তা দেখা যাবে, আর সিস্টেম তারিখগুলো মনে করিয়ে দেবে।

- **Shipments ট্যাব:** একাধিক BL। প্রতিটি শিপমেন্টে আইটেম অনুযায়ী qty, ETA, আগমন আর free time। Status নিজে থেকে বদলাবে (সিদ্ধান্ত ১৩)।
- **গ্রহণের সময় কম, বেশি বা নষ্ট মাল:** `received_qty`, `short_qty` আর `damaged_qty`। Post-এ শুধু **পাওয়া qty** স্টকে যাবে, আর কম পাওয়া মালের দাম বাকি মালের উপর ভাগ হবে (প্রস্তাব, Phase 3-এ চূড়ান্ত)।
- **Documents ট্যাব:** আপলোড, প্রিভিউ আর ধাপভিত্তিক চেকলিস্ট (যেমন `cleared`-এর আগে Bill of Entry লাগবে)। চেকলিস্ট শুধু সতর্ক করবে, আটকাবে না।
- **HS Code master:** তালিকা আর Excel আপলোড। আইটেমে HS code দিলে ডিউটির **অনুমান**-সারি নিজে তৈরি হবে।
- **Dashboard:** §৩.৩। এক endpoint (`GET import/dashboard`) সব টাইল আর সতর্কতা এক query-সেটে দেবে।
- **Items-এ Excel:** বিদ্যমান Excel import স্ক্রিনের দুই ধাপের নিয়ম (আগে দেখো, তারপর লেখো) এখানেও।

**শর্ত:** আইটেমের মোট `shipped_qty` ফাইলের qty ছাড়ায় না। আপলোড করা কাগজ অন্য কোম্পানি খুলতে পারে না। সতর্কতার তারিখ হাতে হিসাব করা উদাহরণের সাথে মেলে।

### Phase 3: Post (স্টক ও হিসাব)

**ফলাফল:** এক চাপে purchase voucher, খরচের journal আর FIFO স্টক তৈরি হবে, সবকিছু ফাইলের সাথে যুক্ত।

1. **Import Settings:** হেডগুলো (Import Cost Clearing, VAT Input, Landed Cost Adjustment, Exchange Gain/Loss) প্রতি কোম্পানিতে **নাম দিয়ে খুঁজে নেওয়া হবে, না থাকলে তৈরি হবে** (`ProductionAccountHead`-এর মতো)। প্রতিটি `cost_type` কোন ডেবিট হেডে যাবে, সেটা settings-এ থাকবে, কোডে লেখা থাকবে না।
2. **প্রিভিউ:** `GET import/file/post-preview/{id}`। কোন voucher হবে, কোন হেডে কত টাকা, কোন গুদামে কত qty, আর কোন বাধা আছে। বাধার তালিকা: আসল খরচে `credit_coa4_id` ফাঁকা, qty ≤ 0, rate নেই, বছর বন্ধ (year closing lock), আগে একবার Post হয়ে গেছে।
3. **Post:** `POST import/file/post/{id}` (`import.stock.post`) একটি DB transaction-এ। ডিজাইনের §৭.২ অনুযায়ী purchase voucher তৈরি হবে শাখার নিজের workflow-এ, landed cost-এর দামে, `import_file_id` দিয়ে। প্রতিটি আসল খরচের জন্য journal হবে। শেষে Clearing শূন্য না হলে পুরো transaction rollback হবে। শুধু **আসল** খরচ Post হবে, অনুমান কখনো হবে না।
4. **নতুন voucher prefix থাকবে না।** বিদ্যমান purchase আর journal টাইপ ব্যবহার হবে। তাই Cash Book, Daily Account Book আর print registry আগের মতোই কাজ করবে।
5. **Late cost:** Post-এর পরে আসা খরচ ডিজাইনের §৫ অনুযায়ী যাবে। যে মাল এখনো স্টকে আছে তার অংশ যাবে Inventory-তে, বিক্রি হয়ে যাওয়া মালের অংশ যাবে COGS adjustment-এ। শুধু পার্থক্যটুকু Post হবে।
6. **Unpost:** `import.stock.unpost` অনুমতি লাগবে, আর ফাইলের কোনো মাল বিক্রি বা ইস্যু হয়ে থাকলে আটকাবে। Voucher মুছে ফেলা হবে না, উল্টো এন্ট্রি দিয়ে বাতিল হবে।
7. **প্রস্তাবিত বিক্রয়মূল্য:** Post-এর পরে "বিক্রয়মূল্য হালনাগাদ করুন" বোতাম থাকবে। পণ্যের `sales_price` শুধু ব্যবহারকারী নিশ্চিত করলেই বদলাবে।
8. **Close:** ফাইল শুধু পড়া যাবে, আর নতুন খরচ যোগ হবে না।

**শর্ত:** ফাইলের মোট খরচ তৈরি হওয়া voucher-এর মোটের সমান। Post-এর আগে আর পরে stock আর ledger মেলে। দ্বিতীয়বার Post বা বছর বন্ধ থাকলে আটকায়। IMPORTER প্ল্যান §৩.৫-এর সংখ্যা দিয়ে late cost যাচাই হয়। আসল controller দিয়ে একটা যাচাই স্ক্রিপ্ট চলবে, আর ব্রাউজারে পুরো পথ একবার হেঁটে দেখা হবে।

### Phase 4: LC, পেমেন্ট ও বিনিময় হার

- **Payments ট্যাব:** margin, LC পেমেন্ট, TT আর ব্যাংক চার্জ। বিদ্যমান voucher ইঞ্জিনেই হবে।
- পেমেন্ট হবে সেদিনের হারে। `amount_foreign × (payment_rate − file fx_rate)` যাবে Exchange Gain/Loss-এ, আর স্টক নড়বে না।
- Post-এর আগের পেমেন্ট যাবে Advance to Supplier-এ, আর Post-এর সময় দেনার সাথে সমন্বয় হবে।
- ফাইলের due = invoice − payments। usance LC হলে পেমেন্টের শেষ তারিখ ড্যাশবোর্ডে সতর্কতা হিসেবে আসবে।

### Phase 5: রিপোর্ট ও প্রিন্ট

| রিপোর্ট | যে প্রশ্নের উত্তর দেয় |
|---|---|
| Import Register | কোন ফাইলে কত মাল, কত খরচ, কোন ধাপে আছে |
| Landed Cost Sheet | প্রতিটি আইটেমের দাম কীভাবে দাঁড়াল (ছাপার জন্য, print designer-এ) |
| File-wise Due | কোন ফাইলে কত বাকি |
| LC Status | কোন LC খোলা আছে, কবে মেয়াদ শেষ |
| Estimate vs Actual | কোন খরচের অনুমান কত ভুল ছিল (পরের অনুমান আরও ভালো করার জন্য) |
| Product Import History | একটা পণ্য কবে কোন দামে, কোন সাপ্লায়ার থেকে এসেছে |
| Supplier Lead Time | PI থেকে আগমন পর্যন্ত গড়ে কত দিন লাগে |

Global search-এ file, PI, LC আর BL নম্বর দিয়ে সরাসরি ফাইল খোলা যাবে।

### Phase 6 (ঐচ্ছিক): মোবাইল

অ্যান্ড্রয়েড অ্যাপে ফাইলের ধাপ আর সতর্কতা শুধু দেখা যাবে। আর **ফোনের ক্যামেরা দিয়ে কাগজের ছবি আপলোড** করা যাবে, যাতে বন্দরে থাকা C&F-এর লোক সরাসরি Bill of Entry তুলে দিতে পারে।

---

## ৭. এক নজরে

```text
Phase 1  ফাইল + আইটেম + খরচ + অনুমানের landed cost + Timeline     ← Excel-এর বদলে এটাই ব্যবহার শুরু
Phase 2  শিপমেন্ট + কাগজ + HS Code + ড্যাশবোর্ড ও সতর্কতা          ← সিস্টেম নিজে মনে করায়
Phase 3  Post: purchase voucher + journal + FIFO স্টক + late cost  ← হিসাব নিজে থেকে মেলে
Phase 4  LC ও পেমেন্ট + FX gain/loss + due                           ← ব্যাংকের হিসাব
Phase 5  ৭টি রিপোর্ট + Landed Cost Sheet প্রিন্ট + সার্চ            ← অভিজ্ঞতা থেকে শেখা
Phase 6  মোবাইল (ঐচ্ছিক)
```

---

## ৮. প্রতিটি Phase-এর যাচাই

- `npm run landed:check`, `npm run help:check`, `npm run i18n:check` আর `npm run build`। আসল exit code দেখা হবে, কারণ pipe দিয়ে চালালে ব্যর্থতা লুকিয়ে যায়।
- API: আসল controller-কে faked Request দিয়ে ডেকে একটা যাচাই স্ক্রিপ্ট। লক্ষ্য: অনুমতি, স্কোপ, ভ্যালিডেশন আর মোট মেলা।
- ব্রাউজারে পুরো পথ একবার হেঁটে দেখা (playwright আর installed Chrome দিয়ে)।
- Phase 3-এর পরে: Trial Balance, Stock Report আর Product Ledger-এ Post-এর আগে আর পরের পার্থক্য হাতে হিসাব করা অঙ্কের সাথে মিলিয়ে দেখা।

---

## ৯. রিপোর যেসব ফাঁদ জানা আছে

| ফাঁদ | কীভাবে এড়ানো হবে |
|---|---|
| স্টক দুই জায়গায় ভাগ হয়ে যাওয়া | Import-এর নিজের স্টক টেবিল থাকবে না, purchase voucher-ই একমাত্র পথ |
| নতুন voucher prefix অনেক রিপোর্ট থেকে বাদ পড়ে | নতুন prefix নেই; purchase আর journal টাইপ ব্যবহার হবে |
| Scheduler বা cron এই সার্ভারে চলে না | সতর্কতা পেজ খোলার সময় হিসাব হবে |
| `can()` exception দেয় | `denyUnlessPermitted()` ব্যবহার হবে |
| টেবিল শুধু SQL ফাইলে থাকলে client DB-তে পৌঁছায় না | প্রতিটি টেবিল patch command-এর `runImportSchema()`-এও যাবে |
| Branch-এর সুইচ server-এ `null` পড়ে | `meta()` দিয়ে পড়া হবে, `$branch->import_module` দিয়ে নয় |
| latin1 কলামে বাংলা লেখায় ত্রুটি | নতুন টেবিল সব `utf8mb4` |
| Report row mapper নতুন কলাম ফেলে দেয় | নতুন কলাম mapper-এ নাম ধরে যোগ হবে |
| Redux তালিকা `{}` দিয়ে শুরু হয় | `Array.isArray` দিয়ে পড়া হবে |
| FX হার পরে বদলালে পুরোনো ফাইলের অঙ্ক নড়ে যায় | তিন সংখ্যার স্ন্যাপশট রাখা হবে |
| ভাগশেষে ১ পয়সার ফারাক | ভাগশেষ শেষ লাইনে যাবে, আর check স্ক্রিপ্ট ধরবে |
| মেনু সব শাখায় দেখা যাওয়া | `import_module` সুইচ, ডিফল্ট বন্ধ |

---

## ১০. প্রথম দিনের কাজ (মালিক "শুরু কর" বললে)

1. §২.২-এর সিদ্ধান্ত ১০–১৬-এ মালিকের সম্মতি।
2. API: `runImportSchema()` (Phase 1-এর ৪টি টেবিল), SQL ফাইল, ১০টি অনুমতি আর একবারের grant।
3. API: `ImportFileController` (list, details, next-no, store, update) আর `import_module` meta key।
4. React: `landedCost.ts` আর `landed:check`।
5. React: `importTypes`, `importSlice`, `ImportFiles` (তালিকা), `ImportFile` (হেডার আর Items ট্যাব)।
6. মেনু, রুট, অনুমতি, Branch Setup-এর টগল, হেল্প আর অনুবাদ।
7. চারটি চেক আর `build`। তারপর ব্রাউজারে একটা ফাইল তৈরি করে যাচাই।
