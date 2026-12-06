# নিরাপত্তা ও অ্যাক্সেস কন্ট্রোল: পরিকল্পনা

পাথগুলো `F:\All_Database\www\cashbook_api`-এর ভেতরের। লাইন নম্বর কমিট `dff1ecba` অনুযায়ী।

## বর্তমান অবস্থা

### রুট-লক (`RoutePermission` middleware)
- `routes/api.php:240-250`-এ বসানো আছে। পারমিশনের ম্যাপ রাখা আছে `config/route_permissions.php`-এ, মোট ৭১৮টা রুট।
- **চালু-বন্ধের সুইচ ডিফল্টে বন্ধ:** `config/route_permission_enforcement.php` → `env('ROUTE_PERMISSIONS_ENFORCE', false)`।
- চালু করলেও আটকায় শুধু তিনটা prefix: `api/asset/`, `api/hotel-setup/`, `api/hrms/attendance/`। বাকি ~৩০টা prefix শুধু মন্তব্যে "পরে আসবে" বলে লেখা আছে।
- ম্যাপে না থাকা রুট আটকায় না, শুধু লগে ওঠে (`RoutePermission.php:80-88`)।

### কন্ট্রোলারের ভেতরের চেক
- ২৮৯টা কন্ট্রোলারের মধ্যে ১০৭টায় পারমিশন চেক আছে। **১৮২টায় নেই।**
- কোম্পানি ১-এর সব ইউজার, আর Super Administrator / DBA / Administrator সব চেক পার হয়ে যান (`app/Providers/AuthServiceProvider.php:43-56`)। এটা ইচ্ছাকৃত।

## ফাইন্ডিং (গুরুত্ব অনুযায়ী)

### ১. যেকোনো স্টাফ ভাউচার ডিলিট, purge বা restore করতে পারে (S)
- **কোথায়:** `app/Http/Controllers/settings/VoucherSettingsController.php`-এর মেথডগুলো: `:22` (`voucherDestroy`), `:434`, `:489`, `:642`, `:682`। কোনোটাতে পারমিশন চেক নেই।
- **রুট:** `routes/api.php:2082-2086`। ম্যাপে `voucher.delete` চাওয়া আছে, কিন্তু এই prefix লক নয়।
- **এখন শুধু যা আটকায়:** নিজের ব্রাঞ্চের বাইরের ভাউচার, অনুমোদিত ভাউচার, আর বন্ধ বছর।
- **সমাধান:** পাঁচটা মেথডেই `denyUnlessPermitted('voucher.delete')` বসানো।

### ২. যেকোনো স্টাফ Approve বা Unapprove করতে পারে, নিজের ভাউচারও (S–M)
- **কোথায়:** `app/Http/Controllers/ApprovalCenterController.php:237-330` (`voucherAction`, একবারে ৫০০টা id পর্যন্ত)।
- **সমস্যা:**
  - একমাত্র চেক `denyStockDocumentApproval` (`:377`, `:383`), সেটাও শুধু stock in/out-এর জন্য।
  - ভাউচার ছাঁকা হয় শুধু কোম্পানি দিয়ে, ব্রাঞ্চ দিয়ে নয়।
  - যে বানিয়েছে, সে নিজেই অনুমোদন করতে পারে (maker-checker নেই)।
- **ঝুঁকি:** অনুমোদন তুলে দিলে এডিট বা ডিলিট খুলে যায় (`helpers.php:2841-2847`)।
- **সমাধান:**
  - `voucher.approve` পারমিশন বা আগে থেকে থাকা `cashbook.approved` (`ReceivedController.php:297`) চাওয়া।
  - `whereIn('branch_id', branchScope())` যোগ করা।
  - `created_by == auth id` হলে আটকানো, তবে privileged ইউজার ছাড়া।
  - remove-এর সময় `assertVoucherOpen(...,'un-approved')` চালানো।

### ৩. ইউজার ও রোল ম্যানেজমেন্টে পারমিশন চেক নেই (S)
- **ইউজার:** `Auth/UserController.php`-এ চেক নেই:
  - `apiStore` (`:1137`)
  - `updateUser` (`:375`; শুধু পাসওয়ার্ড বদলানো `:417`-এ আটকায়)
  - `toggleUserStatus` (`:1300-1340`): যেকোনো স্টাফ Owner-কেও বন্ধ করতে পারে, তাঁর টোকেনও মুছে যায় (`:1334`)।
- **রোল:** `Sys/RolesController.php`-এ `apiStoreRole` (`:381`) আর `apiRolePermissionAssign` (`:297`)-এ কোনো চেক নেই।
- **UI-তে আছে, সার্ভারে নেই:** `CompanyRoleScope::canEditRolePermissions` (`:431`) শুধু UI-এর ফ্ল্যাগ ঠিক করে (`RoleService.php:170`)। সার্ভার এটা মানে না।
- **সমাধান:**
  - `user.create` / `user.edit` / `user.status` আর `role.create` / `role.edit` চেক বসানো।
  - `apiRolePermissionAssign`-এ `canEditRolePermissions()` সার্ভারেও মানানো।
  - Owner বা privileged ইউজারকে শুধু privileged কেউই বন্ধ করতে পারবেন।

### ৪. বেতন, পে-রোল আর লোন সবার জন্য খোলা (S)
- **কোথায়:** এই কন্ট্রোলারগুলোর কোনোটায় একটাও চেক নেই:
  - `Hrms/SalaryController.php` (২৬টা মেথড)
  - `Hrms/PayrollController`
  - `Hrms/Payrolls/LoanController`
  - `Hrms/EmployeeController`
- **সমাধান:** পুরো `api/hrms/` prefix লক করা, অথবা `salary.*` পারমিশন চেক বসানো।

### ৫. রুট-লক চালু করা (M; বেশিরভাগই config আর লগ দেখা)
- লাইভে `ROUTE_PERMISSIONS_ENFORCE=true` দেওয়া।
- এরপর prefix একে একে `locked` তালিকায় তোলা। প্রথমে `user/`, `role/`, `voucher-settings/`, `approval-center/`; তারপর reports → masters → vouchers।
- প্রতিটা ধাপের আগে `permission-audit` লগে "would-block" লাইন দেখে নেওয়া।

### ৬. পেছনের তারিখে এন্ট্রির সীমা নেই (M)
- **কোথায়:** `app/Helpers/helpers.php:950-953` (`apiMainTransactionMaster`)। ক্লায়েন্ট `vrDate` পাঠালে day-close-এর `trx_date` বদলে যায়, কোনো সীমা ছাড়াই।
- **এখন শুধু যা আটকায়:** বন্ধ বছর (`assertPeriodOpen`, `helpers.php:3088`) আর `PERIOD_CLOSED` ট্রিগার।
- **সমাধান:** শেষ day-close তারিখের আগে, বা N দিনের বেশি পেছনে এন্ট্রি দিতে `voucher.backdate` পারমিশন লাগবে। বিকল্প: এমন ভাউচার `is_approved=0` হয়ে Approval Center-এ যাবে।

### ৭. পুরোনো Blade ওয়েব রুট শুধু সেশন লগইনে সুরক্ষিত (S মুছতে / L ঠিক করতে)
- `routes/web.php`-এ ~৪৯৯টা রুট, শুধু `['auth']` দিয়ে সুরক্ষিত। কোম্পানি দিয়ে ছাঁকা নেই, পারমিশনও নেই।
- **সমস্যার জায়গা:**
  - `web.php:329` → `Products/ItemUploadController.php:435-460` (`openingBalanceUpdate`): কোম্পানি বা ব্রাঞ্চ না দেখেই `AccTransactionDetails::find`, তারপর debit/credit লিখে দেয়।
  - `web.php:482` → `AssetIssueController::printIssueChallan`: কোম্পানি না দেখে `MainTransactionMaster::find` (`:255`)।
  - `web.php:792` → `VoucherFilesUploaderController::store` (`:184`): কোম্পানি না দেখে `findOrFail`, তারপর ছবি বদলে দেয়।
  - `web.php:747-749`: `confidential/edit-data`।
  - `web.php:122`: পাবলিক `/debug`, config-এর মান ফেরত দেয়।
  - `web.php:131`: `Auth::routes()`-এর `/register`।
- **সমাধান:** Blade UI আর না লাগলে রুট গ্রুপগুলো মুছে ফেলা। লাগলে `find()`-গুলোতে কোম্পানি দিয়ে ছাঁকা যোগ করা, `Auth::routes(['register'=>false])` দেওয়া, আর `/debug` মুছে ফেলা।

### ৮. লগইন ও সেশন (প্রতিটা S; 2FA M)
- **রেট লিমিট** (`app/Providers/AppServiceProvider.php:116-126`): এখন সীমা আছে `identity|ip` আর IP ধরে। শুধু অ্যাকাউন্ট ধরে কোনো সীমা নেই।
  → যোগ করতে হবে `Limit::perMinute(10)->by($identity)`।
- **টোকেনের মেয়াদ:** Sanctum টোকেন ৩০ দিন চলে (`config/sanctum.php:53`)। কিছুক্ষণ ব্যবহার না হলে বাতিল হওয়ার নিয়ম নেই।
- **পাসওয়ার্ড রিসেট:** `Auth/ForgotPasswordController.php:239-240`-এ পুরোনো টোকেন বাতিল হয় না।
  → `reset()`-এ সব টোকেন মুছে দিতে হবে।
- **পাসওয়ার্ডের নিয়ম:** শুধু `min:8`।
  → `Password::defaults()` দিয়ে নিয়ম কড়া করা।
- **2FA নেই।**
  → Owner আর Admin-এর জন্য TOTP (ঐচ্ছিক)।
- **"অন্য সব ডিভাইস থেকে লগআউট" endpoint** বানানো।
- **আগে থেকে আছে:** ডিভাইসের তালিকা আর revoke, ডিভাইস লিমিট, লগইন লগ (ব্যর্থ চেষ্টাসহ), বন্ধ ইউজার সাথে সাথে আটকানো, OTP ৫ বার চেষ্টার সীমা।

### ৯. নিরাপত্তার বদলের অডিট নেই (M)
- **কী লগ হয় না:**
  - রোলের পারমিশন বদল শুধু ফাইল লগে যায় (`RolesController.php:348-363`)।
  - ইউজার তৈরি, রোল বদল, বন্ধ করা বা পাসওয়ার্ড সেট করা কোথাও লেখা থাকে না।
- **`VoucherTrail` ছাড়াই `main_trx_master`-এ লেখে:**
  - `Asset/AssetIssueController`
  - `Asset/AssetReceiveController`
  - `Products/ItemUploadController`
  - `Tourism/TourismVisitorController`
  - `Tourism/VisaController`
  - `Services/Asset/DepreciationRun`
  - `Services/Hotel/HotelVoucher`
- **সমাধান:**
  - একটা `security_events` টেবিল বানানো (actor, target, action, before/after)। এটা দেখানো হবে আগে থেকে থাকা Audit Trail স্ক্রিনে।
  - উপরের ফাইলগুলোতে `VoucherTrail` বসানো।

### ১০. ভুলের বার্তায় ভেতরের তথ্য যায় (S–M)
- ৬৮টা কন্ট্রোলারের ১৪৮ জায়গায় `$e->getMessage()` সরাসরি ক্লায়েন্টে যায়। উদাহরণ: `VoucherSettingsController.php:678`।
- **সমাধান:** একটা `foundError($e)` হেল্পার: ভেতরে `report($e)` করবে, বাইরে সাধারণ বার্তা দেবে। সাথে লাইভে `APP_DEBUG=false` নিশ্চিত করা।

### ১১. কিছু ভাউচার এডিটে লক চেক নেই (M)
- `denyUnlessVoucherEditable` (`helpers.php:2829`) মাত্র ১৩টা কন্ট্রোলারে চালানো হয়।
- **চেক ছাড়া পথ:**
  - Realestate `ProjectPurchaseController::update`
  - `ProductionSales/Purchase update`
  - `UnitSaleController`
  - `SalesOrderController`
  - `ReportsController.php:8952`: সরাসরি অঙ্ক বদলায়।
- **সমাধান:** প্রতিটা update বা অঙ্ক-বদলের endpoint-এর শুরুতে `denyUnlessVoucherEditable($mainTrxId)` চালানো।

## যা ঠিক আছে
- **কোম্পানির ডেটা আলাদা রাখা:** request থেকে `company_id` নিয়ে তার ওপর ভরসা করার জায়গা পাওয়া যায়নি। `branch_id` যায় `branchInReach` / `branchScope` / `findScopedBranch` দিয়ে।
- **Mass assignment:** ঠিক আছে।
- **`User` মডেল:** `password` আর `remember_token` লুকানো থাকে।
- **CORS:** নির্দিষ্ট origin-এর তালিকা আছে। তবে লাইভের তালিকা থেকে `localhost` আর `.test` সরানো যায়।

## দ্রুত সারার কাজ
রুট-লক চালু করা + ১, ২, ৩, ৪ + ৮ (রিসেটে টোকেন বাতিল, অ্যাকাউন্ট ধরে সীমা) + ৭ (অব্যবহৃত ওয়েব রুট মুছে ফেলা)।
