# চেহারা ও ব্যবহারের সুবিধা: পরিকল্পনা

পাথগুলো `F:\All_Database\cashbookbd_react\src`-এর ভেতরের।

**সার্বিক অবস্থা ভালো।** শেয়ার করা অংশগুলো ঠিকমতো চলছে:
- theme token আর `surfaceStyles`
- `buttonStyles`: ৩৯৫টা ফাইলে
- শেয়ার করা `Table`: ১৫৪টা ফাইলে
- গ্লোয়িং পিল ট্যাব: ২১টা ফাইলে

যা বাকি, তা হলো এগুলো এড়িয়ে যাওয়া কিছু স্ক্রিন, আর কয়েকটা নিরাপত্তা-জাল যা এখনও নেই।

## ১. ErrorBoundary নেই, 404 রুটও নেই (S)
- **এখন:**
  - `ErrorBoundary`, `componentDidCatch`, `errorElement`: কোনোটা নেই। একটা প্রিন্ট শিট ক্র্যাশ করলেও পুরো অ্যাপ সাদা হয়ে যায় (react-to-print ১১৪টা ফাইলে)।
  - `App.tsx`-এ ৬৭৩টা `<Route>`, কিন্তু `path="*"` নেই। ভুল URL-এ খালি লেআউট আসে।
- **পরে যেমন হবে:**
  - DefaultLayout-এর `<Outlet/>`-এর চারপাশে একটা `ErrorBoundary`, `pathname` দিয়ে key দেওয়া, যাতে অন্য পেজে গেলে রিসেট হয়। এতে থাকবে "কিছু ভুল হয়েছে" কার্ড, আর Reload ও Dashboard বোতাম, সব `t()` দিয়ে।
  - `<Route path="*">`, যেটা `components/modules/pages/NoAccess.tsx` ব্যবহার করবে, কারণ হিসেবে "পেজ পাওয়া যায়নি"।
- **NoAccess.tsx-এ সাথে ঠিক করার কাজ:**
  - `text-gray-500/600` বদলে থিমের রং।
  - অনুবাদ না হওয়া লেখা ("Requested:", "Usage:", "Current status:") `t()`-তে তোলা।

## ২. টোস্ট ১.৫ সেকেন্ডে মিলিয়ে যায় (S)
- **এখন:**
  - `main.tsx`-এ সব টোস্টের জন্য `autoClose={1500}`।
  - কল আছে ১,২৪৪টা `toast.error`, ৪৪৮টা `toast.success`, ৩৭৯টা `toast.info`।
  - মাত্র ~১০টা ফাইল নিজে সময় বাড়িয়েছে: ChequeRegister ৮–১০ সেকেন্ড, YearClosing ১২ সেকেন্ড, `refusalToast.ts` ১০ সেকেন্ড।
- **পরে:** success ~২.৫ সেকেন্ড। error আর warning ৬–৮ সেকেন্ড, অথবা বন্ধ বোতাম না চাপা পর্যন্ত। এক জায়গায় বদলালেই হবে।

## ৩. পুরো স্ক্রিন আটকানো লোডার; খালি অবস্থার কোনো শেয়ার করা কম্পোনেন্ট নেই (M)
- **এখন:**
  - **পুরো স্ক্রিনের লোডার:** `common/Loader/index.tsx` পুরো পেজ জুড়ে বসে। ২৫৩টা ফাইলে আছে, এর মধ্যে ৬৪ জায়গায় `{loading && <Loader/>}`।
  - **skeleton কম:** `animate-pulse` মাত্র ৭টা ফাইলে। `KpiRow.tsx`-এর রং hardcoded, Modern থিমে ভুল দেখায়।
  - **শুধু "Loading..." লেখা:** ২১টা ফাইলে। কয়েকটায় বোতামের লেখাই "Loading..." হয়ে যায়: BankPayment, BankReceived আর তাদের Tiles সংস্করণ।
  - **খালি অবস্থা:** `EmptyState` কম্পোনেন্ট নেই। ~১০০টা আলাদা আলাদা "No … found" লেখা।
- **পরে:**
  - `Table`-এ একটা `loading` prop: ৫টা ঝিকিমিকি সারি, থিমের রঙে।
  - একটা `<EmptyState icon title hint action/>` কম্পোনেন্ট।
  - পুরো স্ক্রিনের লোডার থাকবে শুধু সেভের সময়।

## ৪. শেয়ার করা `Table`: হেডার আটকে থাকে না, পাশাপাশি সারির আলাদা রং নেই, hover-এর রং থিম মানে না (S–M)
- **এখন:**
  - `Table.tsx`-এ শুধু `overflow-x-auto` (`:691`)। হেডার স্ক্রলের সাথে চলে যায়।
  - পাশাপাশি সারিতে আলাদা হালকা রং (zebra) কোথাও নেই।
  - hover-এর রং hardcoded: `hover:bg-blue-50 dark:hover:bg-gray-700` (`:748`)। পুরো অ্যাপে এমন ৬১টা।
  - `tabular-nums` মাত্র ৪৫টা ফাইলে।
- **পরে:**
  - `max-h`-এর ভেতরে হেডার আটকে থাকবে।
  - ঐচ্ছিক zebra।
  - hover-এর রং থিম token থেকে।
  - ডানে সাজানো কলামে `tabular-nums` নিজে থেকে বসবে।
- **ফোনে বাইরে চলে যাওয়া টেবিল** (`overflow-x-auto` ছাড়া নিজস্ব `<table>`):
  - `reports/profit-loss/ProfitLoss.tsx`
  - `reports/ledger-with-product/LedgerWithProduct.tsx`
  - `reports/branch-stock-report`
  - `branch-transfer-report`
  - `branch-receive-report`
  - `monthly-statement/MonthlyStatementBody.tsx`
  - `import/ImportFile.tsx`
  - `import/reports/LandedCostSheet.tsx`
  - `real-estate/sales/UnitSalePage.tsx`
  - `approval-center/ApprovalAudit.tsx`
  - এবং আরও কয়েকটা (মোট ~১৭)।

## ৫. থিম না মানা hardcoded রং (মোট L; প্রতিটা ফাইল S)
- **এখন:**
  - ৫০৫টা ফাইলে ~৮,১০০টা hardcoded রঙের class। ৪৫৮টা ফাইল আগে থেকেই `var(--c-*)` ব্যবহার করে, তাই কাজ অর্ধেক হয়ে আছে।
  - `dark:` জোড়া Light আর Dark সামলায়, কিন্তু Modern (`html[data-design='brand']`) সামলায় না।
- **সবচেয়ে খারাপ স্ক্রিন** (প্রিন্ট ফাইল বাদে):

| ফাইল | hardcoded রং |
|---|---|
| `branch/AddBranch.tsx` | ৯৮ |
| `hotel/booking/FolioScreen.tsx` | ৫৭ |
| `Sidebar/index.tsx` | ৫৫ |
| `real-estate/building-flat/FlatLayout.tsx` | ৫৪ |
| `reports/balance-sheet/BalanceSheet.tsx` | ৫২ |
| `hrms/attendance/AttendanceDevices.tsx` | ৪৮ |
| `hotel/reports/HotelReports.tsx` | ৪৭ |
| `hotel/booking/BookingFormScreen.tsx` | ৪৪ |
| `dashboard/ConstructionDashboard.tsx` | ৪৪ |
| `hotel/booking/BookingsScreen.tsx` | ৪০ |
| `hotel/booking/CheckOutScreen.tsx` | ৩৭ |

- **dark জোড়া ছাড়া `bg-white`:** ৪২টা লাইন। সবচেয়ে বেশি `user/my-tasks/MyTasks.tsx` আর `FlatLayout.tsx`, ৬টা করে।
- **প্রিন্ট ফাইল বাদ:** কাগজে সাদা ঠিকই আছে।
- **পরে:** ফাইল ধরে ধরে `CARD`, `SURFACE`, `TABLE_*` আর `text-[rgb(var(--c-text-muted))]`-এ বদলানো। হোটেল বুকিংয়ের স্ক্রিনগুলো সবচেয়ে বেশি চোখে পড়ে, ওগুলো আগে।

## ৬. হালকা ধূসর লেখায় কনট্রাস্ট কম (M)
- **এখন:**
  - `text-gray|slate-300/400/500` আছে ২,৫০৭ বার, আর `--c-text-muted` token মাত্র ৩৬৩ বার।
  - ড্যাশবোর্ডে ছোট লেখায় অনেক বেশি ব্যবহার হয়েছে।
  - লগইন পেজের বাঁ দিকের অংশে (`pages/Authentication/SignIn.tsx` ~১৮৪–২৩০) ১১px লেখায় `text-white/40`, `/45`।
- **পরে:** muted token-এ বদলানো। লগইন পেজের ছোট লেখা ~`/65`।

## ৭. পাঁচটা ড্যাশবোর্ড একরকম নয় (M)
- **এখন:**
  - **KpiRow:** Construction, Trading আর ComputerAccessories শেয়ার করা `KpiRow` ব্যবহার করে। Hotel আর RealEstate করে না।
  - **Hotel নিজের কিট বানিয়েছে:** `HotelDashboard.tsx:120-135`-এ নিজের `CARD`, `CARD_HEAD`, `Tile`, `dashboardKit.tsx` থেকে না নিয়ে।
  - **চার্ট:** Hotel আর RealEstate-এ একটাও নেই।
  - **চার্টের থিম দুইভাবে আসে:** `getApexTheme` (`chartTheme.ts`), আর অন্যদিকে `readToken`।
  - **skeleton:** শুধু Construction-এ আছে।
- **পরে:**
  - পাঁচটাই `dashboardKit`-এর `CARD` / `Tile` আর `KpiRow` ব্যবহার করবে।
  - নতুন preset: `HOTEL_TILES` (occupancy, ADR), `REAL_ESTATE_TILES` (collection, due)।
  - প্রতিটায় একটা ট্রেন্ড চার্ট, `getApexTheme` দিয়ে।
  - সব কটায় KPI skeleton।

## ৮. সাইডবারের প্রধান মেনুর সক্রিয় চিহ্ন পুরোনো স্টাইলে (S)
- **এখন:**
  - `components/Sidebar/index.tsx` (৩,৩২২ লাইন): ২৫টা প্রধান মেনু সারিতে একই hardcoded `bg-gray-200 ... border-l-4 border-blue-500`। উদাহরণ: `:771`, `:834`, `:856`।
  - `${cond && '...'}` লেখার কারণে নিষ্ক্রিয় সারিতে "false" class বসে যায়।
- **পরে:** `sidebarStyles.ts`-এ `GROUP_ROW_BASE` আর `GROUP_ROW_ACTIVE`। সাব-মেনুর `SUB_MENU_ACTIVE`-এর সাথে মিলবে, তিন থিমেই।

## ৯. এখনও পুরোনো ট্যাব (S)
- `hrms/attendance/AttendanceDevices.tsx:1554`: underline ট্যাব → `tabPill()`।
- `hrms/attendance/AttendanceSetup.tsx:504`: খাড়া `border-r-4` ট্যাব → `tabPill()`।
- `production/ProductionEntry.tsx:1026`: হাতে বানানো ধাপের `tablist` → `StepTimeline`।

## ১০. অনুবাদ না হওয়া ইংরেজি (L, ধীরে ধীরে)
- **এখন:**
  - `toast.*('literal'`: ৮৯৩টা।
  - JSX-এ সরাসরি লেখা: ~২,১৩১টা।
  - `placeholder="..."`: ৬৩৮টা।
  - `UiTranslator` শুধু অভিধানে হুবহু থাকা লেখা অনুবাদ করে। পুরো বাক্য ধরতে পারে না।
- **সবচেয়ে বেশি:**
  - **JSX-এ:**
    - `account-deletion/AccountDeletionDetail.tsx` (২৫)
    - `orders/OrderTransactionPrint.tsx` (২৩)
    - `settings/print-designer/bandEditors.tsx` (২১)
  - **toast-এ:**
    - `hrms/attendance/AttendanceEntries.tsx` (৩০)
    - `real-estate/installments/RealEstateInstallmentCreate.tsx` (২০)
  - **SignIn.tsx-এর মার্কেটিং অংশ:** ১৮৪–২৫৫।
- **পরে:** আগে toast আর খালি বা লোডিং অবস্থার বার্তা, কারণ এগুলো সবচেয়ে বেশি চোখে পড়ে।

## ১১. কিছু কাঁচা control বাকি (S)
শেয়ার করা `fieldClass` / `FIELD_HEIGHT` আর `buttonStyles` ব্যবহার না করা স্ক্রিন:
- `hrms/attendance/AttendanceDevices.tsx`: ২০টা বোতাম।
- `production/ProductionEntry.tsx`: ৯টা বোতাম, ৩টা input।
- `website-templates/WebsiteTemplateEditor.tsx`
- `pages/AccountDeletion/AccountDeletionRequest.tsx`: পাবলিক পেজ।
- `branch/AddBranch.tsx`: ৪টা input।

## ১২. কিবোর্ড ফোকাস দেখা যায় না (S–M)
- **এখন:** `outline-none` ৯৩টা, অথচ `focus-visible:` মাত্র ৩২টা।
- **নামহীন বন্ধ বোতাম:** `inter-branch-transfer/ReceiveTransferModal.tsx` আর `ReverseTransferModal.tsx`-এ icon-only বন্ধ বোতামে কোনো লেবেল নেই।
- **পরে:**
  - `tokens.css`-এ একটা global `:focus-visible { outline: 2px solid rgb(var(--c-primary)); outline-offset: 2px }`।
  - ওই দুটো বোতামে `aria-label={t('common.close')}`।

## আরও (চেহারা নয়)
- `App.tsx`-এ ৩৪৭টা import একসাথে লোড হয়, `lazy()` বা `Suspense` নেই। প্রথম লোড ভারী। পেজ ধরে lazy load করা (M)।
- লগইন আর রেজিস্ট্রেশন পেজ আগে থেকেই থিম অনুযায়ী সুন্দর। বাকি শুধু কনট্রাস্ট আর `t()`।

## প্রস্তাবিত ক্রম
১, ২, ৪, ৩, ৮, ৭, তারপর বাকিগুলো।
