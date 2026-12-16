# Owner-নিয়ন্ত্রিত রোলভিত্তিক সুবিধা: পরিকল্পনা

**ভিত্তি:** Role Dashboard Cards (২০২৬-১২-০৪-এ তৈরি)। নতুন যেকোনো সেটিং একই ছাঁচে বানানো যায়:
- প্রতি `(company_id, role_id)` একটা সারি।
- কিছু সেট না থাকলে কোনো বাধা নেই।
- কে বদলাতে পারবে, তা ঠিক করে `canManage()`: Owner অথবা Admin।

**রেফারেন্স:** `F:\All_Database\www\cashbook_api\app\Services\Dashboard\DashboardCards.php`

**সহজ পথ:** যেখানে উত্তর শুধু হ্যাঁ বা না, সেখানে নতুন টেবিল না বানিয়ে একটা পারমিশন যোগ করাই যথেষ্ট (`app\Services\Role\PermissionCatalog.php`)।

API পাথ `F:\All_Database\www\cashbook_api`-এর ভেতরের, React পাথ `F:\All_Database\cashbookbd_react\src`-এর ভেতরের।

## ১. কেনা দাম আর লাভ রোল অনুযায়ী লুকানো (M), সবচেয়ে বেশি মূল্য
- **এখন:**
  - প্রোডাক্ট ড্রপডাউন সবাইকে কেনা দাম পাঠায়: `item.purchase_price as label_3` (`app\Http\Controllers\Products\ItemController.php:779`)। একই কাজ হয় `Labour\LabourItemController.php:260`-এ।
  - বিক্রির স্ক্রিনে লাইভ "Profit Tk./Loss Tk." দেখায়: `modules\invoices\trading\TradingCombinedEntry.tsx:352-379, 1426`, আর `TilesCombinedEntry.tsx`।
  - `PermissionCatalog.php`-এ কেনা দাম বা লাভের কোনো পারমিশন নেই।
- **কোথায় বসবে:**
  - **API:** একটা `price.cost.view` পারমিশন। না থাকলে `ItemController.php:779`-এ `label_3` / `purchase_price` null হয়ে যাবে।
  - **লাভ আর স্টক মূল্যের রিপোর্ট:** `app\Http\Controllers\Reports\ReportsController.php`।
  - **ওয়েব:** settings-এ একটা `can_see_cost` ফ্ল্যাগ (`SettingsController::getSettings`)। এটা দিয়ে লাভের অংশ আর কেনা দামের কলাম লুকাবে: Trading ও Tiles এন্ট্রি, Product List, Add/Edit Product।
  - **মোবাইল:** `data\repository\ProductRepository.kt`, `InvoiceRepository.kt`।

## ২. রোল অনুযায়ী সর্বোচ্চ ডিসকাউন্ট %, আর কেনা দামের নিচে বিক্রি বন্ধ (M)
- **এখন:** কোনো সীমা নেই (`app\Http\Controllers\Inventory\*`)।
- **কোথায় বসবে:**
  - **সার্ভারে, বিক্রির store আর update-এ:**
    - `Inventory\TradingSalesController.php`
    - `TradingCombinedController.php`
    - `SalesController.php`
    - `ElectronicsSalesController.php`
    - `Production\ProductionSalesController.php`
  - **এন্ট্রি স্ক্রিনে:** আগেভাগে সতর্কবার্তা।
- **কেন:** সেলসম্যানের হাতে মার্জিন বেরিয়ে যাওয়া বন্ধ হবে।

## ৩. টাকার সীমায় অনুমোদন (M)
- **এখন:**
  - সব ভাউচার `'is_approved' => '0'` হয়ে জন্মায়:
    - `CommonFunction\AccountsTransaction.php:87,152,233,285,351`
    - `ReturnTransaction.php`
    - `helpers.php:1125`
  - অনুমোদন হয় সব, নয়তো কিছুই না: `ApprovalCenterController::voucherAction` (`:260`)।
- **আগের উদাহরণ:** Attendance-এ auto-approve আছে (`AttendanceDeviceController.php:941`, `$settings->autoApprove(...)`)।
- **কোথায় বসবে:** ভাউচার তৈরির সময় `AccountsTransaction` / `ReturnTransaction`-এ। অঙ্ক রোলের সীমার মধ্যে থাকলে `is_approved=1`।
- **সীমা কোথায় রাখা হবে:** প্রতি রোল বা প্রতি কোম্পানি।

## ৪. সেভের পর এডিট বা ডিলিটের সময়সীমা (S–M)
- **এখন:**
  - অনুমোদিত ভাউচার এডিট করা যায় না:
    - `settings\VoucherSettingsController.php:86`
    - `ProductInController.php:266,395`
    - `CompanySchemeSaleController.php:138`
  - অনুমোদন না হলে যতদিন খুশি এডিট করা যায়।
- **কোথায় বসবে:** `VoucherSettingsController` আর প্রতিটা মডিউলের update-এ চেক: `created_at`-এর পর N ঘণ্টা বা দিন পার হলে আটকে যাবে।

## ৫. প্রিন্ট আর এক্সেল এক্সপোর্টের অনুমতি (M)
- **এখন:** ~১২০টা ফাইলে ~৩৩৬ জায়গায় প্রিন্ট বা এক্সপোর্ট আছে, কোনো বাধা ছাড়াই। `menuPermissions.ts`-এ আছে শুধু `print.template.view` (`:142`)।
- **সহজ পথ:** একটা `report.export` পারমিশন। চেক হবে শেয়ার করা report toolbar আর print component-এ, আর সার্ভারের Excel রুটে।
- **সতর্কতা:** ব্রাউজার থেকে তবুও প্রিন্ট করা যায়। তাই এটা বাধা দেয়, পুরো নিরাপত্তা নয়।

## ৬. কাস্টমারের মোবাইল নম্বর বা বকেয়া ঢেকে রাখা (M)
- **এখন:** নেই। পার্টির ডেটা আসে `Party\PartyController.php` আর `Coa\Coal4\Coal4Controller.php:98` থেকে।
- **কেন:** স্টাফ কাস্টমার নিয়ে চলে যায়, এমন ব্যবসায় কাজে লাগবে।

## ৭. লগইনের সময় বা IP সীমা, রোল অনুযায়ী (M)
- **এখন:**
  - ডিভাইস লিমিট আছে, তবে সেটা প্ল্যান ঠিক করে, Owner নয় (`AuthController.php:117-147`, `SubscriptionLimitService::maxDevicesPerUser`)।
  - ডিভাইসের IP আগে থেকেই রাখা হয় (`device_ip`, `AuthController.php:150`)।
- **কোথায় বসবে:**
  - লগইনের সময় `AuthController`-এ।
  - চালু সেশনের জন্য `app\Http\Middleware\LastUserActivity.php` / `EnsureUser.php`-এর পাশে একটা middleware।
- **সহজ বাড়তি:** রোল অনুযায়ী Owner-এর ঠিক করা ডিভাইস সীমা, যেটা প্ল্যানের সীমার চেয়ে কম হবে।

## ৮. লগইনের পর প্রথম পেজ, রোল অনুযায়ী (S)
- **এখন:** সবাই ড্যাশবোর্ডে যায় (`DashboardIndex.tsx`)।
- **কোথায় বসবে:** settings-এ একটা `landing_path`। লগইনের পর সেখানে পাঠানো হবে (`pages\Authentication\SignIn.tsx`, `App.tsx`)।
- **কেন:** ক্যাশিয়ার বা সেলসম্যান সরাসরি বিক্রির স্ক্রিনে যাবেন। Dashboard Cards দিয়ে কারও ড্যাশবোর্ড খালি হয়ে গেলে এটা আরও কাজে লাগবে।

## দরকার নেই, আগে থেকেই আছে
- **সাইডবার মেনু লুকানো:** পারমিশন দিয়ে হয় (`Sidebar\menuPermissions.ts`, `hasMenuPermission.ts`)।
- **ইউজারের নিজের মেনু সাজানো আর লুকানো:** আছে (`Sidebar\sidebarCustomization.tsx`)।
- **কোন ব্রাঞ্চ পর্যন্ত যাওয়া যাবে:** `CompanyRoleScope::branchesQuery` / `branchIdsInReach` (`:222,245`) দিয়ে ঠিক হয়। Owner এটা প্রতি ইউজারে সেট করতে পারেন কিনা, দেখা হয়নি।

## প্রস্তাবিত ক্রম
আগে ১, ২, ৩: মার্জিন, ডিসকাউন্ট আর টাকার ওপর আসল নিয়ন্ত্রণ। তারপর ৪, দ্রুত হয়ে যায়। ৫ আর ৮ সস্তা কাজ, আর Owner সাথে সাথে চোখে দেখবেন।
