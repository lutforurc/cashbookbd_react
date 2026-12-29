# Backend টেস্ট ফেল — বিস্তারিত রিপোর্ট

তারিখ: ২০২৬-১২-১২
রিপো: `F:\All_Database\www\cashbook_api` (Laravel)
প্রসঙ্গ: quotation/fittings/print টেমপ্লেট কাজের পরে পুরো backend টেস্ট স্যুট চালানো হয়েছিল। এই ডকুমেন্টে শুধু **আগে থেকেই থাকা** ফেলগুলোর কারণ ও সমাধানের দিক লিপিবদ্ধ।

---

## ১. পরিবেশ ও ফল

| বিষয় | মান |
|---|---|
| PHP | 8.4.28 (NTS, Windows x64) |
| Laravel | 13.45.0 |
| টেস্ট DB | SQLite `:memory:` (`site_check` connection) |
| Backend HEAD | `b0d26162` |
| Working tree | পরিষ্কার; শুধু `.phpunit.cache/test-run-history` modified |
| কমান্ড | `php artisan test --no-coverage` |
| ফল | **172 passed, 69 failed, 855 assertions, 56.48s** |

টেস্ট bootstrap: `tests/TestCase.php`। আসল migration MySQL-নির্ভর (raw statements, triggers), তাই টেস্টের জন্য **হাতে গড়া SQLite schema** (`createSchema()`) ব্যবহার হয়। এটি non-memory DB হলে নিজেই refuse করে, অর্থাৎ আসল বই ছোঁয়ার ঝুঁকি নেই।

পুরো রানের লগ:
`C:\Users\lutfo\AppData\Local\Temp\commandcode\shellout\2026-12-12T12-14-20-206Z-fg-fugkin.log`

---

## ২. ফেল করা ক্লাস ও সংখ্যা

```
 1  Tests\Feature\Deletion\AccountDeletionRequestTest
 2  Tests\Feature\Hrms\AdmsAttendanceTest
 1  Tests\Feature\Hrms\AttendancePermissionTest
 5  Tests\Feature\Hrms\AttendanceReportFilterTest
15  Tests\Feature\Hrms\AttendanceRosterApprovalLeaveTest
11  Tests\Feature\Hrms\AttendanceRulesAndLockTest
 2  Tests\Feature\Hrms\PayrollEngineFixesTest
10  Tests\Feature\Hrms\SalaryComponentTest
 9  Tests\Feature\Hrms\SalaryRevisionTest
 6  Tests\Feature\Hrms\SalaryStructureTest
 2  Tests\Feature\Site\BuilderApiTest
 4  Tests\Feature\Site\ContactApiTest
 1  Tests\Feature\Site\ProductPrivacyTest
```

মোট ৬৯টি। কোনো quotation, unit fittings, print template টেস্ট স্যুটে নেই।

---

## ৩. কারণ ১ — হাতে গড়া schema-য় টেবিল/কলাম নেই (HRMS-এর প্রায় সব ফেল)

একক ক্লাস আলাদা চালালেও একই ফল:

```
$ php artisan test --filter=AttendanceReportFilterTest
5 failed

SQLSTATE[HY000]: General error: 1 no such table: metas
(Connection: site_check, Database: :memory:,
 SQL: select * from "metas" where "identify_id" = 21 and "branch_id" = 21
      and "meta_key" = hrm_module limit 1)
```

- অ্যাপের HRMS রিকোয়েস্টে `hrm_module` মেটা-গেট আছে। `metas` আসল প্রোডাকশন টেবিল (seeder-এ ব্যবহৃত), কিন্তু `tests/TestCase::createSchema()` বা HRMS টেস্টগুলোর নিজস্ব `create...Schema()`-এ এটি তৈরি হয় না।
- `SalaryComponentTest`-এর একটি টেস্ট আলাদা চালিয়ে `storage/logs/laravel.log`-এও একই `no such table: metas` পাওয়া গেছে (log timestamp `2026-12-12 18:25:05`)। অর্থাৎ Attendance ও Salary — দুই ক্ষেত্রেই একই root cause।
- `PayrollEngineFixesTest`-এ schema-য় আরও দুটি কলাম নেই:

```
SQLSTATE[HY000]: General error: 1 no such column: house_rent
(update "hrm_employees" set "basic_salary" = 10000, "house_rent" = 0,
 "updated_by" = ?, "updated_at" = ... where "id" = 22)

SQLSTATE[HY000]: General error: 1 no such column: updated_by
(update "hrm_employees" set "basic_salary" = 10000,
 "updated_by" = ?, "updated_at" = ... where "id" = 40)
```

- HRMS টেস্ট ক্লাসগুলো নিজেরাই `Schema::connection('site_check')->create(...)` দিয়ে টেবিল বানায় (যেমন `SalaryRevisionTest::createRevisionSchema()`, `hrm_employees` সহ), কিন্তু সেগুলো অ্যাপের বর্তমান schema-র চেয়ে পুরোনো।
- `meta_key = hrm_module` প্রশ্নটি `identify_id = 21`, `branch_id = 21` দিয়ে আসে — অর্থাৎ অ্যাপের module-gate কোড সক্রিয়, শুধু টেবিলটি অনুপস্থিত।

**উপসংহার:** ৫০০ এররগুলো অ্যাপের বাগ নয় — টেস্ট-হার্নেস পুরোনো schema-তে চলছে।

---

## ৪. কারণ ২ — rate limiter টেস্টের মধ্যে রিসেট হয় না (429)

```
Expected response status code [200] but received 429.
```

- `routes/account_deletion.php` → `throttle:5,1` (config `account_deletion.rate_limit_per_minute`, ডিফল্ট ৫)। ক্লাসটাই ৫টির বেশি submission করে। **একা চালালেও** ৩টি ফেল (২টি 429), ১৭ পাস:

```
$ php artisan test --filter=AccountDeletionRequestTest
3 failed, 17 passed

FAILED  a submission without confirmation is rejected   → expected 422, got 429
FAILED  a company request needs a company name          → expected 200, got 429
FAILED  submission creates only a request and sets no guard → expected 200, got 429
```

- `routes/site_api.php` → `POST public/site/contact`-এ `throttle:20,1`। পুরো স্যুটে ৪টি Contact টেস্টই 429; **একা চালালে** ৩টি পাস, শুধু genuine submission 422 (নিচে কারণ ৩)।
- সব রিকোয়েস্ট `127.0.0.1` থেকে; লিমিটার কাউন্টার টেস্টের মাঝে clear হয় না — তাই টেস্ট অর্ডার/একই মিনিটে আগের রান অনুযায়ী ফল বদলায়। পুরো রানে Deletion-এ ১টি, একা চালালে ৩টি — এটাই order-dependence-এর প্রমাণ।

---

## ৫. কারণ ৩ — পুরোনো প্রত্যাশা (feature বেড়েছে, টেস্ট আপডেট হয়নি)

### ক) Template gallery — ২ প্রত্যাশা, বাস্তবে ৭

`BuilderApiTest::test_the_template_gallery_lists_both_templates_render_ready`

```
Expected: ['professional', 'shop']
Actual:   ['professional', 'shop', 'retail', 'restaurant', 'service', 'wholesale', 'clinic']
```

### খ) Product payload — ৮ কী প্রত্যাশা, বাস্তবে ১২

`ProductPrivacyTest::test_the_payload_carries_only_the_safe_fields`

```
Expected: id, title, description, category, price, price_text, image_url, is_featured
Actual:   ... image_url, image_srcset, image_alt, image_width, image_height, is_featured
```

### গ) Contact form — নতুন bot-delay নিয়ম

`ContactApiTest::test_a_genuine_submission_is_stored_for_the_owning_company` একা চালালে:

```
Expected 200, received 422
```

কারণ `PublicContactApiController`-এ নতুন নিয়ম:

```php
public const MIN_ELAPSED_MS = 3000;
if ((int) $request->input('_elapsed_ms', 0) < self::MIN_ELAPSED_MS) {
    return response()->json(['ok' => false, 'message' => 'Please take a moment before sending.'], 422);
}
```

টেস্ট `_elapsed_ms` পাঠায় না। honeypot/validation/unknown-host টেস্টগুলো আগেই return করে বলে পাস করে।

---

## ৬. কারণ ৪ — viewer-এর 403 (আলাদা তদন্ত দরকার)

```
$ php artisan test --filter=test_a_viewer_may_read_but_not_write
Expected response status code [200] but received 403.
at tests\Feature\Site\BuilderApiTest.php:64   (GET /api/site)
```

- টেস্ট `grantThroughRole($viewer, ['site.view'])` দিয়ে role + `role_has_permissions` + `model_has_roles` (team_id = company) হাতে বসায়।
- অ্যাপের `SiteAccess::allows()` → `CompanyRoleScope::isPrivileged()` / `effectivePermissions()` পথ ব্যবহার করে। হয় টেস্ট-ফিক্সচারের team-scoped role wiring এখন অসম্পূর্ণ, নয়তো access-এর আচরণ বদলেছে।
- এটি isolated-ভাবেও reproduce হয়। quotation/fittings/print কমিটে `site` বা role কোড ছোঁয়া হয়নি।
- সিদ্ধান্ত নেওয়া দরকার: টেস্ট পুরোনো, না আসল permission regression।

---

## ৭. কেন এই ফেলগুলো quotation/fittings/print কাজের ফল নয়

Backend-এ শেষ দুটি কমিটি মোট **৭টি ফাইল** ছুঁয়েছে:

```
87ee7d09  Quotation permanent delete; Unit Fittings includes parking
  app/Http/Controllers/Quotation/QuotationController.php
  app/Http/Controllers/Realestate/UnitFittingController.php
  config/route_permissions.php
  database/sql/2026_12_05_quotations.sql
  routes/api.php                              (১ লাইন)

b0d26162  Update
  app/Http/Controllers/Realestate/UnitFittingController.php
  app/Http/Controllers/settings/PrintTemplateController.php
```

- ফেল করা ক্লাসগুলোর একটি نیز উপরের কোনো ফাইল ব্যবহার করে না।
- Backend tree `b0d26162`-এ পরিষ্কার; ফেলগুলো HEAD কোড থেকেই reproduce হয় (আলাদা চালিয়েও)।
- অর্থাৎ এগুলো **pre-existing**; নতুন regression শনাক্ত করা কঠিন হয়ে পড়ছে, কারণ স্যুট আগে থেকেই লাল।

> টেস্ট রান `storage/logs/laravel.log` ও `.phpunit.cache/test-run-history` বদলায়; এগুলো কমিটে না রাখাই ভালো।

---

## ৮. ঠিক করার প্রস্তাবিত ক্রম

1. **`metas` টেবিল যোগ করুন** `tests/TestCase::createSchema()`-এ (প্রোডাকশন schema অনুযায়ী: `identify_id`, `branch_id`, `meta_key`, `meta_value`, timestamps ইত্যাদি)। এতে HRMS-এর বেশিরভাগ ৫০০ একসাথে ঠিক হবে।
   বিকল্প: টেস্টে `hrm_module` গেট config দিয়ে বন্ধ করা — কিন্তু তখন গেটের নিজের আচরণ আর টেস্ট হবে না।
2. **HRMS টেস্ট-স্কিমায় অনুপস্থিত কলাম** যোগ করুন: `hrm_employees.house_rent`, `hrm_employees.updated_by` (এবং অন্য যা যা ৫০০ দেয় — response/log দেখে নিন)।
3. **Rate limiter রিসেট**: `TestCase::setUp()`/`tearDown()`-এ সংশ্লিষ্ট কী clear, অথবা থ্রটল-আক্রান্ত ক্লাসে `withoutMiddleware(ThrottleRequests::class)` ব্যবহার। `throttle:5,1` ক্লাসের নিজের পোস্ট-সংখ্যার চেয়ে কম, তাই শুধু order ঠিক করলে হবে না।
4. **পুরোনো প্রত্যাশা আপডেট**:
   - template তালিকা — ৭টি কী assert করুন, বা `assertContains` ব্যবহার করুন;
   - product payload — নতুন image কী-গুলো যোগ করুন;
   - Contact টেস্টে `_elapsed_ms => 3100` পাঠান।
5. **viewer 403** — `SiteAccess`/`CompanyRoleScope` বনাম টেস্ট role-সেটআপ আলাদা করে যাচাই করুন; তারপর ঠিক করুন টেস্ট না কোড।
6. **সতর্কতা:** শুধু টেস্ট সবুজ করতে প্রোডাকশন কোড বদলাবেন না। আগে ঠিক করুন কোন পক্ষ (টেস্ট নাকি আচরণ) পুরোনো।

---

## ৯. পুনরুৎপাদনের কমান্ড

```bash
cd F:/All_Database/www/cashbook_api

# পুরো স্যুট
php artisan test --no-coverage

# আলাদা করে যাচাই
php artisan test --filter=AttendanceReportFilterTest
php artisan test --filter=AccountDeletionRequestTest
php artisan test --filter=ContactApiTest
php artisan test --filter=test_a_viewer_may_read_but_not_write
php artisan test --filter=test_the_list_is_scoped_to_the_company_and_ordered_pay_head_first

# নির্দিষ্ট এরর দেখতে
php artisan test --filter=<TestName>   # এরপর storage/logs/laravel.log-এর শেষ অংশ দেখুন
```

---

## ১০. ২০২৬-১২-২৯ — স্যুট সবুজ: **261 passed, 0 failed**

এই রিপোর্টের পরে অবস্থা বদলে গিয়েছিল: **168 failed, 93 passed**। §৩–§৬-এর কারণগুলো (metas, HRMS কলাম, rate limiter, পুরোনো প্রত্যাশা, viewer 403) এর মধ্যেই অন্য কাজে সারানো হয়ে গিয়েছিল। নতুন কারণ ছিল দুটি:

1. **প্রায় সব ফেল ছিল 404, আর এর কারণ টেন্যান্সি।** `1f31aff4` (২০২৬-১২-১০)-এর পরে লোকাল `.env`-এ (আর ক্যাশ করা `bootstrap/cache/config.php`-এ) `TENANCY_ENABLED=true` থাকে। ফলে `ResolveTenant` টেস্টের হোস্টকে অচেনা ধরে `Not found` ফেরত দিত। অ্যাপে কোনো বাগ ছিল না।
   সমাধান: `tests/TestCase::setUp()`-এ `'database.tenancy' => false` বসানো হয়েছে। `tests/Feature/Tenancy/*` নিজেরাই প্রতিটি টেস্টে এটা চালু করে, তাই সেগুলোর ওপর প্রভাব পড়েনি।
2. **`AccountDeletionRequestTest`-এর ২টি ফেল ছিল 403।** `f5d7bb08` (২০২৬-১২-২২) signed-in submit-এর আগে `account.deletion.request` অনুমতি চাওয়া শুরু করেছে। এটা ইচ্ছাকৃত পরিবর্তন, কিন্তু টেস্টের `makeOwner()` সেই অনুমতি দিত না।
   সমাধান: `makeOwner()` এখন `grantThroughRole()` দিয়ে owner-কে অনুমতিটি দেয়। "ordinary user may not" টেস্টটি এখনো পাস করে, অর্থাৎ gate-টা এখনো কাজ করছে।

প্রোডাকশন কোডে কোনো পরিবর্তন করা হয়নি। বদলেছে শুধু `tests/TestCase.php` আর `tests/Feature/Deletion/AccountDeletionRequestTest.php`।
