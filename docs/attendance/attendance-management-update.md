
## 29. Employee Attendance Category, Policy, Overtime And Shift Roster

এই section-এর উদ্দেশ্য হলো একই Attendance Management System-এর মধ্যে মাসিক কর্মচারী, দৈনিক হাজিরা ভিত্তিক শ্রমিক এবং শিফট ভিত্তিক সিকিউরিটি গার্ডদের আলাদা নিয়মে attendance, overtime এবং salary calculation manage করা।

### 29.1 Employee Attendance Category

প্রতিটি employee-এর জন্য একটি attendance category থাকবে। এই category employee master থেকে নির্ধারিত হবে, যাতে attendance entry, shift selection, overtime এবং salary calculation একই জায়গা থেকে সঠিক নিয়মে কাজ করতে পারে।

প্রস্তাবিত category:

1. Monthly Employee
2. Daily Labour
3. Security Guard / Shift Based Employee

Suggested values:

```text
monthly
daily
shifting
```

### 29.2 Required Update In `hrm_employees`

Attendance policy সঠিকভাবে চালানোর জন্য `hrm_employees` table-এ নিচের field যোগ করার প্রস্তাব করা হলো।

Minimum required fields:

```text
employment_type
attendance_policy_id
default_shift_id
```

Recommended additional fields:

```text
overtime_eligible
daily_wage
ot_rate
standard_work_minutes
```

Field description:

| Field | Purpose |
| --- | --- |
| `employment_type` | Employee monthly, daily নাকি security guard তা নির্ধারণ করবে |
| `attendance_policy_id` | কোন attendance rule/policy follow করবে |
| `default_shift_id` | Employee-এর default shift, যেমন 08:00 AM - 05:00 PM |
| `overtime_eligible` | Employee overtime পাবে কি না |
| `daily_wage` | দৈনিক হাজিরা ভিত্তিক শ্রমিকের দৈনিক মজুরি |
| `ot_rate` | Overtime rate, hourly বা fixed rule অনুযায়ী |
| `standard_work_minutes` | এক দিনের standard duty minutes |

Example:

| Employee Type | employment_type | default_shift_id | overtime_eligible |
| --- | --- | --- | --- |
| Monthly Employee | `monthly` | General 08-05 Shift | No |
| Daily Labour | `daily` | General 08-05 Shift | Yes |
| Security Guard / Shift Based | `shifting` | Optional | Depends on roster/policy |

### 29.3 Attendance Policy Table

Employee-এর attendance rule আলাদা রাখার জন্য `attendance_policies` table ব্যবহার করা উচিত। এতে future change সহজ হবে এবং employee table অতিরিক্ত rule দিয়ে ভারী হবে না।

Suggested fields:

```text
id
name
employment_type
default_shift_id
standard_work_minutes
minimum_work_minutes
half_day_minutes
grace_minutes
early_out_minutes
overtime_enabled
overtime_after_minutes
late_deduction_after_count
early_out_deduction_after_count
status
```

Example policies:

| Policy | Type | Rule |
| --- | --- | --- |
| Monthly Staff Policy | monthly | Fixed salary, late/early out deduction, no overtime |
| Daily Labour Policy | daily | Daily wage, overtime after standard duty |
| Shifting Duty Policy | shifting | Roster based shift, night shift support |

### 29.4 Monthly Employee Rule

Monthly employee সাধারণত fixed monthly salary পাবে।

Rule:

- Default duty time: 08:00 AM to 05:00 PM
- Attendance না থাকলে absent হবে
- Late, early out, half day rule apply হবে
- Overtime সাধারণত payable হবে না, unless management enables it
- Salary deduction monthly salary থেকে attendance summary অনুযায়ী হবে

Attendance entry:

```text
Employee
Date
Branch
Shift
In Time
Out Time
Status
Approval Status
```

### 29.5 Daily Labour Rule

Daily labour দৈনিক হাজিরা ভিত্তিতে কাজ করবে।

Rule:

- Default duty time: 08:00 AM to 05:00 PM
- Attendance থাকলে ১ দিনের হাজিরা count হবে
- Standard duty time-এর বেশি কাজ করলে overtime count হবে
- Daily wage এবং overtime rate employee বা policy থেকে আসবে
- Attendance absent হলে ঐ দিনের daily wage payable হবে না

Overtime example:

```text
In Time: 08:00 AM
Out Time: 07:00 PM
Standard End Time: 05:00 PM
Overtime: 02:00 Hours
```

Recommended calculation:

```text
Normal payable day = 1 day
Overtime minutes = actual worked minutes - standard work minutes
Overtime amount = overtime hours * ot_rate
```

### 29.6 Security Guard / Shift Based Employee Rule

Security guard-দের fixed 08:00 AM to 05:00 PM rule দিয়ে manage না করে roster based shift দিয়ে manage করা উচিত।

Security guard-এর জন্য shift examples:

| Shift | Start | End | Night Shift |
| --- | --- | --- | --- |
| Day Guard | 08:00 AM | 05:00 PM | No |
| Evening Guard | 05:00 PM | 11:00 PM | No |
| Night Guard | 11:00 PM | 08:00 AM | Yes |

Night shift rule:

- Shift যে তারিখে শুরু হবে, attendance সেই তারিখে count হবে
- Out time পরের দিনে হলেও attendance date shift start date অনুযায়ী থাকবে
- `is_night_shift` true হলে system cross-date out time support করবে

### 29.7 Security Guard Shift Roster

Security guard duty আগে থেকে assign করার জন্য আলাদা roster table থাকা উচিত।

Suggested table: `hrm_employee_shift_rosters`

Suggested fields:

```text
id
employee_id
branch_id
shift_id
duty_date
status
remarks
created_by
updated_by
created_at
updated_at
```

Roster example:

| Employee | Date | Branch | Shift |
| --- | --- | --- | --- |
| Rahim | 2026-06-07 | Head Office | Night Guard |
| Karim | 2026-06-07 | Head Office | Day Guard |

Manual Attendance screen behavior:

- Employee এবং date select করলে roster থেকে assigned shift auto load হবে
- Roster না থাকলে employee-এর default shift দেখানো যেতে পারে
- Security guard-এর ক্ষেত্রে shift ছাড়া attendance save করা যাবে না
- Night shift হলে out date internally next day হতে পারে

### 29.8 Manual Attendance Entry Behavior By Employee Type

Manual Attendance screen-এ employee select করার পর system employee type অনুযায়ী behavior বদলাবে।

Monthly employee:

- Default shift auto select হবে
- In/Out time দিয়ে attendance save হবে
- Overtime field hide বা disabled থাকবে

Daily labour:

- Default shift auto select হবে
- Out time standard end time-এর বেশি হলে overtime calculate হবে
- Overtime approval required করা যেতে পারে

Security guard:

- Date অনুযায়ী roster shift auto select হবে
- Night shift হলে cross-date attendance support হবে
- Roster না থাকলে warning দেখাবে

### 29.9 Salary Integration

Monthly employee salary:

```text
Payable salary = monthly salary - absent/late/early out/half day deduction
```

Daily labour salary:

```text
Payable amount = present days * daily_wage + overtime amount
```

Security guard salary:

```text
Payable salary = policy based salary + approved overtime/extra duty, if enabled
```

### 29.10 Reports Needed For This Policy

Additional reports:

1. Employee Type-wise Attendance Report
2. Daily Labour Attendance And Overtime Report
3. Security Guard Roster Report
4. Shift-wise Attendance Report
5. Overtime Approval Report
6. Monthly Payable Summary By Employment Type

### 29.11 Implementation Recommendation

Recommended implementation order:

1. Add employee attendance category fields in `hrm_employees`
2. Create or update `attendance_policies`
3. Link employee with attendance policy and default shift
4. Add daily labour overtime calculation
5. Create security guard shift roster table
6. Update Manual Attendance screen to auto-load policy/shift/roster
7. Update monthly attendance summary and salary integration


### 29.12 OT & Pay Rules (built 2026-11-22)

Per-branch rows in `hrm_attendance_settings` (key/value, branch row beats company row). **Every default is the old behaviour**, so a tenant that never opens the tab is paid as before.

| key | values | default |
|---|---|---|
| `ot_basis` | `total` (worked - shift length) / `after_shift_end` | `total` |
| `ot_count_early_arrival` | 1 / 0 | 1 |
| `ot_rounding` | `minute` / `half_hour` / `hour` | `minute` |
| `ot_round_threshold` | minutes of a part unit that round up (0-59) | 30 |
| `ot_round_at_threshold` | `up` / `down` | `up` |
| `ot_holiday_all` | 1 = every minute on a weekly/calendar holiday is OT | 0 |
| `ot_holiday_multiplier` | rate multiplier on those days | 1 |
| `pay_late_deduction` | 0 = late/early-out never costs days | 1 |
| `pay_absent_deduction` | 0 = absent days stay counted but are paid | 1 |

Shift column `hrm_attendance_shifts.night_cutoff_minutes` (NULL = off): on a day shift a punch earlier than start minus this is the previous day's exit.

Code: `AttendanceTimesCalculator` (OT, `roundOvertime()`), `AttendancePunchProcessor::attendanceDateFor()` (cut-off), the two monthly sums in `SalaryController::attendanceSummariesForSalary()` and `AttendanceManagementController` (deductions), `AttendanceCalendar::isHoliday()`. API `GET/POST /api/hrms/attendance/rules`. Schema: `php artisan patch:attendance-devices` or `database/sql/2026_11_22_attendance_overtime_rules.sql`.

A pending (unapproved) day now carries its overtime: approval only flips the status, so it used to stay 0 for good. Payroll still pays OT only on present/late/early_out days.

Shift columns `break_start` / `break_end` (TIME, NULL = none): only the overlap of the worked span with the break is taken off `work_minutes`, and the break length comes off the shift-length yardstick too (so `total` basis is unchanged by lunch). Leaving before the break loses nothing.

## 30. কাজের অবস্থা — কী হয়েছে, কী বাকি (২০২৬-১২-০১, কোড যাচাই করে; হালনাগাদ ২০২৬-১২-০২)

যাচাই: API `cashbook_api` (Hrms controllers, `app/Services/Hrms/*`, routes), UI `src/components/modules/hrms/attendance/*`।

### ✅ হয়ে গেছে

| বিষয় | কোথায় |
|---|---|
| `hrm_employees`-এ `employment_type`, `attendance_policy_id`, `default_shift_id`, `overtime_eligible`, `daily_wage`, `ot_rate` | `Employee` model, `EmployeeController` (default `monthly`) |
| Attendance Policy (`hrm_attendance_policies`) | `AttendanceManagementController::policyList/Store/Update`, Attendance Setup স্ক্রিন |
| Shift (night shift, `night_cutoff_minutes`, `break_start/end`) | `shiftStore/Update`, `AttendanceShift`, `AttendanceTimesCalculator` |
| Security guard roster (`hrm_employee_shift_rosters`) | `shiftRosterList/Store/Update`; পাঞ্চ ও হাতের এন্ট্রি দুই জায়গাতেই roster → default shift (`AttendanceShift::resolveShiftId`) |
| Weekly holiday, Holiday calendar (half day holiday সহ) | `weeklyHoliday*`, `holiday*`, `AttendanceCalendar`, Holiday Calendar Report |
| Leave type, balance, application/approval, sandwich leave, unpaid leave | `leaveType*`, `leaveApplication*`, `sandwichLeaveDays`, `syncLeaveBalanceUsage` |
| হাজিরা খাতা (আগের Manual Attendance): একক/বাল্ক এন্ট্রি, approve, delete, bulk clear, audit history | `/api/hrms/attendance/entries/*`, `AttendanceEntries.tsx`, `AttendanceAuditHistory.tsx` |
| Late / early out / half day / absent হিসাব, মাসিক summary (লক করা মাস) | `statusForDate`, `monthlySummary`, `lockedSummaryMonth` |
| **মাস লক (২০২৬-১২-০২):** কর্মীর ঐ মাসের চালু বেতন শিট (monthly বা overtime, voucher চালু) থাকলে তার হাজিরা — এন্ট্রি, সংশোধন, মোছা, bulk, approve, ছুটির আবেদন/অনুমোদন, roster-এর পুনর্হিসাব, মেশিনের পাঞ্চ — কিছুই বদলায় না; bulk-এ লক করা কর্মী বাদ পড়ে নাম দেখায়। শিট মুছলে/বাতিল করলে খোলে; আলাদা কিছু জমা থাকে না | `App\Services\Hrms\AttendanceMonthLock` |
| **একই দিনে আবার এন্ট্রি (২০২৬-১২-০২):** আগের সারি চুপচাপ বদলায় না — API `code = entry_exists` ফেরত দেয়, স্ক্রিন জিজ্ঞেস করে, "হ্যাঁ" হলে `update_existing = 1` দিয়ে আবার পাঠায় | `attendanceStore`, `AttendanceEntries.tsx` |
| **অনুমোদনের আলাদা অনুমতি (২০২৬-১২-০২):** হাজিরা `hrm.attendance.approve`, ছুটি `hrm.leave.approve` (আগে দুটোই `hrm.attendance.update`; patch একবার পুরোনোদের দেয়)। admin ছাড়া কেউ নিজের দেওয়া এন্ট্রি অনুমোদন করতে পারেন না (`code = own_entry`) | `config/route_permissions.php`, `attendanceApprove` |
| **Leave Balance স্ক্রিন (২০২৬-১২-০২):** Attendance-এর ট্যাব — বছর অনুযায়ী প্রতিটি কর্মী ও ছুটির ধরনের কোটা, নেওয়া (বেতনসহ) দিন, বাকি; ব্যালান্স সারি না থাকলে ছুটির ধরনের কোটাই পুরোটা | `GET /api/hrms/attendance/leave-balances` (`hrm.leave.view`), `LeaveBalance.tsx` |
| **Roster বদলালে দিন আবার হিসাব (২০২৬-১২-০২):** ওই দিনের হাজিরা নতুন শিফটে late / early out / OT আবার হিসাব হয় — হাতে সংশোধন করা, reject করা বা লক করা মাসের সারি ছাড়া। একই কর্মীর একই দিনে দুটো roster দিলে 500 নয়, বার্তা | `shiftRosterStore/Update` |
| **Daily রিপোর্ট (২০২৬-১২-০২):** এক মাস পুরোটা আসে; ৬২ দিনের বেশি পরিসরে ২০০০ সারিতে থামে আর স্ক্রিন সতর্ক করে তারিখ ছোট করতে বলে। Absent ফিল্টার আর ভুয়া absent বানায় না — ছুটির দিন, সেদিন চালু সাপ্তাহিক ছুটি, ভবিষ্যতের দিন আর যোগদানের আগের দিন absent নয় | `attendanceReport`, `AttendanceReport.tsx` |
| **সাপ্তাহিক ছুটি তারিখ ধরে (২০২৬-১২-০২):** মাসের মাঝে শুরু/শেষ হওয়া weekly-holiday নিয়ম নিজের from/to তারিখেই খাটে (আগে পুরো মাসের জন্য বাদ পড়ত) | `weeklyHolidayDates()` |
| **Policy-র নিয়ম চালু (২০২৬-১২-০২):** কর্মীর নিজের policy, না থাকলে তার employment type-এর সক্রিয় policy (রিপোর্টেও একই — `AttendanceShift::policyIdSql()`)। Grace / half-day / early-out: শিফট → policy → ডিফল্ট। Policy-তে Overtime বন্ধ = ঐ policy-র সবার OT বন্ধ (কর্মীর `overtime_eligible` শুধু আরও কমায়); পুরোনো সব policy-তে patch একবার Overtime চালু করে, নতুন policy ডিফল্টে চালু। OT-র মাপকাঠি (`total` basis): কর্মীর Standard Work Minutes → শিফটের দৈর্ঘ্য − বিরতি → policy-র overtime-after → policy-র standard → ৪৮০। `minimum_work_minutes`-এর কম কাজ = half day। রাতের শিফটে মধ্যরাতের পরের in-time পরদিনের সময় (দেরি) | `AttendanceTimesCalculator`, `AttendanceShift::policyFor()` |
| OT ও পে নিয়ম (§29.12) | `/api/hrms/attendance/rules` |
| Salary integration: absent/unpaid leave/late কাটা, OT, attendance bonus। শিট (২০২৬-১২-০২): **Monthly = monthly + shifting**, **Overtime (Daily Basis) = সব daily labour + OT-eligible**; "ওভারটাইম বেতনের সঙ্গে" শাখায় overtime শিটে শুধু daily labour। half-day দিনের OT-ও summary-তে যায়; অফিস-ঘোষিত হাফ ডে Monthly Summary-তে পুরো দিন | `SalaryController::attendanceSummariesForSalary()`, `SalaryCalculator`, Salary Sheet |
| রিপোর্ট: Attendance, Employee-wise, Monthly Matrix (প্রিন্ট), Branch summary, Overtime (প্রিন্ট), Exception, Holiday calendar, Unmatched punches | `hrms/attendance/*Report*.tsx` |
| Excel export (২০২৬-১২-০১): Daily, Alerts (Absent / Late / Early Out), Overtime, Employee-wise, Monthly (খোলা ট্যাব — Summary বা গ্রিড) | `src/components/utils/utils-functions/exportExcel.ts`; বোতাম `t('uiLabel.Excel')` |
| ফেস মেশিন (ADMS/PUSH), কর্মচারী সিঙ্ক, analytics, ডিভাইস health, রাত→দিনের শিফট, Unmap = মেশিনের বাইরে রাখা | বিস্তারিত `face-attendance-adms.md` §১২–১৬ |

### ⏳ বাকি / হয়নি

1. ~~**Excel export**~~ — ✅ হয়ে গেছে (২০২৬-১২-০১), উপরের টেবিল দেখুন। নম্বরগুলো §31-এ ব্যবহৃত, তাই সারিটা রাখা হলো।
2. **মোবাইল পাঞ্চ ও GPS attendance** (Phase 3) — হয়নি। মোবাইল অ্যাপে শুধু HRM ফর্ম আছে, পাঞ্চ নেই।
3. **Overtime Approval Report** (§29.10-এর ৫ নম্বর) আলাদা রিপোর্ট হিসেবে নেই; Overtime Report-ই এখন একমাত্র।
4. **Security Guard Roster Report** (§29.10-এর ৩ নম্বর) আলাদা রিপোর্ট নেই; roster শুধু Setup-এর তালিকায় দেখা যায়।
5. ~~**Shift-wise / Employment type-wise attendance report**~~ — ✅ হয়ে গেছে (২০২৬-১২-০১), §31.2 দেখুন। নম্বরগুলো §31-এ ব্যবহৃত, তাই সারিটা রাখা হলো।
6. **Monthly Payable Summary By Employment Type** (§29.10-এর ৬ নম্বর) — আলাদা রিপোর্ট নেই; monthly / daily / shifting আলাদা করে মাসের মোট পাওনা দেখার জায়গা নেই।
7. ফেস মেশিনের বাকি কাজ (মোবাইলে বোতাম ভাঙা, Time Rule লাইভে পাঠানো, ৩০ মিনিট সেটিং, মুখ কপি) — `face-attendance-adms.md` §১৪।

(হালনাগাদ ২০২৬-১২-০২: ২, ৩, ৪, ৬ ও ৭ নম্বর এখনো বাকি — কোডে Security Guard Roster Report, Overtime Approval Report বা Monthly Payable Summary নেই।)

## 31. পরিকল্পনা: তিনটি নতুন রিপোর্ট (২০২৬-১২-০১)

§30-এর ৪, ৫ ও ৬ নম্বর বাকি কাজের পরিকল্পনা। কোড দেখে লেখা, তাই প্রতিটি ধাপে কোন ফাইল বদলাবে তাও আছে। কাজের ক্রম: **৩১.২ → ৩১.১ → ৩১.৩** — সবচেয়ে কম ঝুঁকিরটা আগে।

### ৩১.০ যা আগে থেকেই আছে (কাজে লাগবে)

| জিনিস | কোথায় | কাজে লাগবে |
|---|---|---|
| Roster ডেটা | `hrm_employee_shift_rosters` (employee, branch, shift, `duty_date`, status, remarks); একজনের এক দিনে একটাই সারি | ৩১.১ |
| Roster তালিকার API | `GET /api/hrms/attendance/shift-rosters` — branch, shift, employee, `date_from`/`date_to` ফিল্টার আছে, কিন্তু **পাতা ভাগ করা** আর হাজিরা জোড়া নেই | ৩১.১-এর ভিত্তি |
| হাজিরা রিপোর্টের API | `AttendanceManagementController::attendanceReport()` (`GET .../attendance/entries/report`) — প্রতিটি সারিতে আগেই `emp.employment_type` আর নিয়ন্ত্রক শিফটের `shift_name` আসে (`AttendanceShift::joinGoverningShift`) | ৩১.২ |
| বেতন খরচের রিপোর্ট | `SalaryController::departmentSalaryCost()` + `DepartmentSalaryCost.tsx` — বানানো বেতন শিট (`hrm_salary_payments`, voucher চালু) ডিপার্টমেন্ট ধরে যোগ করে; OT শিট আলাদা | ৩১.৩-এর নমুনা |
| রিপোর্টের ট্যাব | `src/components/services/tabGroups.ts` → `ATTENDANCE_REPORT_TABS`; বেতনের ট্যাবে Department Salary Cost | নতুন ট্যাব বসানো |
| প্রিন্ট | `OvertimeReportPrint.tsx` (react-to-print, Rows ও Font ঘর) | ৩১.১ |
| Excel | `src/components/utils/utils-functions/exportExcel.ts` (২০২৬-১২-০১) | তিনটিতেই |

### ৩১.১ Security Guard Roster Report

**কী দেখাবে:** তারিখের পরিসরে কে কোন শিফটে ছিলেন, আর **আসলে এসেছিলেন কি না**। শুধু তালিকার জন্য Setup-এর roster তালিকাই যথেষ্ট; রিপোর্টের আসল কাজ পরিকল্পনা আর হাজিরা পাশাপাশি দেখানো।

**API**
1. নতুন route `GET /api/hrms/attendance/reports/roster` → `AttendanceManagementController::rosterReport()`।
   - ইনপুট: `branch_id`, `date_from`, `date_to` (সর্বোচ্চ ৬২ দিন), ঐচ্ছিক `shift_id`, `employee_id`।
   - `hrm_employee_shift_rosters` + employee + shift + branch, আর `hrm_attendance_entries`-এর সাথে `(employee_id, duty_date = attendance_date)` left join। রাতের শিফটে হাজিরার তারিখ শিফট শুরুর দিন (§29.6), তাই একই তারিখে মেলানোই ঠিক।
   - প্রতিটি সারি: তারিখ, শিফট (নাম, শুরু, শেষ, রাতের কি না), কর্মী, In, Out, হাজিরার status, আর ফল: **Attended / Late / Absent / Leave / Upcoming** (আজকের পরের তারিখ)।
   - পাতা ভাগ নয় — পুরো পরিসর একবারে (`shiftRosterList`-এর `paginated()` নয়)।
   - `summary`: শিফট ও দিন অনুযায়ী মোট — কতজন রোস্টারে, কতজন এসেছেন, কতজন আসেননি।
2. অনুমতি: নতুন `hrm.attendance.roster.report.view` (দল "HRM Attendance")। `AddUnitTypeToBuildingUnits`-এর attendance রিপোর্টের তালিকায় (যেখানে `hrm.overtime.report.view` আছে) যোগ, `config/route_permissions.php`-এ route বসানো, আর যাদের `hrm.attendance.report.view` আছে তাদের একবার দেওয়া (grant mark)।

**UI**
3. নতুন ফাইল `src/components/modules/hrms/attendance/ShiftRosterReport.tsx`, route `hrms_shift_roster_report` (`/hrms/attendance/roster-report`), `ATTENDANCE_REPORT_TABS`-এ "Roster" ট্যাব; `menuRoutes.ts` ও `globalSearchItems.ts`-এ যোগ।
4. ফিল্টার: From, To, Branch, Shift, Employee, Load। ডিফল্ট: এই সপ্তাহ (শনি–শুক্র)।
5. দুই ভিউ (ট্যাব):
   - **তালিকা** — Date, Shift (সময়সহ), ID, Employee, In, Out, ফল। Absent লাল, Upcoming ধূসর।
   - **সপ্তাহের গ্রিড** — সারিতে কর্মী, কলামে দিন, ঘরে শিফটের ছোট নাম; না এলে ঘরে লাল দাগ। নিচে প্রতিদিন শিফটভিত্তিক মোট।
6. প্রিন্ট: `ShiftRosterReportPrint.tsx`, `OvertimeReportPrint`-এর মতো Rows ও Font ঘরসহ; গ্রিড ভিউ landscape। Excel: `exportExcel`, যে ভিউ খোলা সেটাই।
7. সব নতুন লেখা `t('…')` দিয়ে; key `src/locales/en/common.json`-এ, বাংলা `src/locales/bn/`-এ (আর `public/locales/` থাকলে সেখানেও)।
8. Help: `public/help/hrms.json`-এ নতুন topic `shift-roster-report`, স্ক্রিনের সাথে সংযোগ; তারপর `npm run help:check` ও `npm run i18n:check`।

**টেস্ট (API):** রাতের শিফট (২৩:০০–০৮:০০) পরের দিন সকালে বের হলেও Attended; roster আছে কিন্তু হাজিরা নেই → Absent; ভবিষ্যতের তারিখ → Upcoming; অন্য কোম্পানির roster দেখা যায় না।

### ৩১.২ Shift-wise ও Employment type-wise Attendance — ✅ হয়ে গেছে (২০২৬-১২-০১)

**যা হলো (পরিকল্পনা থেকে যেখানে আলাদা, তা লেখা আছে):**
- API `attendanceReport()`: `shift_id` আর `employment_type` (`monthly` / `daily` / `shifting`, অন্য কিছু হলে 422)। হাজিরার সারিতে নিয়ন্ত্রক শিফট (`sh.id`) দিয়ে ছাঁকা, ছুটির সারিতে কর্মীর নিজের শিফট (`default_shift_id`, না থাকলে `attendance_shift_id`) দিয়ে। প্রতিটি সারিতে এখন `shift_id`, ছুটির সারিতেও `employment_type`।
- **পরিকল্পনা থেকে আলাদা:** দলভিত্তিক মোট API-র `summary`-তে নয়, স্ক্রিনে তালিকার সারি থেকেই গোনা হয়। কারণ "Absent/Missing" সারিগুলো স্ক্রিন নিজে বানায়, API জানে না — API-তে গুনলে মোট আর তালিকা মিলত না।
- UI `AttendanceReport.tsx` (শুধু Daily ট্যাব): Shift, Employee Type আর Group by ঘর; Group by নির্বাচন করলে তালিকার ওপরে মোটের টেবিল (কর্মী, উপস্থিত, দেরি, আগে প্রস্থান, অর্ধদিবস, অনুপস্থিত, ছুটি, ছুটির দিন, ওটি ঘণ্টা, সর্বমোট)। Excel-এ এটা দ্বিতীয় sheet (`exportExcel` এখন একাধিক sheet নেয়)।
- **পুরোনো বাগ ঠিক হলো:** কর্মচারী তালিকার API `employee_id` পাঠায় hash করা লেখা হিসেবে (আসল নম্বর `id`-তে)। স্ক্রিন সেটা দিয়েই "Absent/Missing" সারি বানাত, তাই হাজিরা থাকা কর্মীও Absent হিসেবে আবার আসতেন, আর অনুমোদিত ছুটির দিনও Absent দেখাত। এখন `id` দিয়ে মেলানো হয়।
- সীমা: এন্ট্রি নেই এমন দিনে (Absent/Missing) শিফট ধরা হয় কর্মীর নিজের শিফট থেকে, সেদিনের roster বা policy-র শিফট থেকে নয়।
- অনুবাদ: `attendanceReport.*` (en, bn)। Help: `attendance-daily-reports`-এ নতুন অংশ।
- টেস্ট: API `tests/Feature/Hrms/AttendanceReportFilterTest.php` (৫টি) — ছাঁকা ছাড়া সবাই; ধরন অনুযায়ী ছুটির দিনসহ; শিফট আগে এন্ট্রির, না থাকলে কর্মীর; দুটি ফিল্টার একসাথে; ভুল ধরন 422। পুরো HRM টেস্ট ৮৪/৮৪।
- TypeScript: বদলানো চারটি ফাইলে কোনো type error নেই (`npx -y -p typescript@5 tsc --noEmit -p tsconfig.json`, ফাইল ধরে ছাঁকা)। ⚠️ এই repo-তে শুধু `npx tsc` লিখলে TypeScript চলে না — অন্য একটা npm package চলে, যা কিছুই যাচাই করে না।

**মূল পরিকল্পনা (রেফারেন্সের জন্য):**

নতুন রিপোর্ট নয় — Daily Attendance Report-এ দুটি ফিল্টার আর "Group by"। API আগেই `employment_type` আর `shift_name` পাঠায়, তাই কাজ ছোট।

**API** (`attendanceReport()`)
1. validate-এ যোগ: `shift_id` (integer), `employment_type` (`monthly` / `daily` / `shifting`)।
2. select-এ যোগ: নিয়ন্ত্রক শিফটের id (`sh.id as shift_id`)। ছুটির সারির select-এ `emp.employment_type` যোগ (এখন নেই), আর ছুটির সারির শিফট হিসেবে কর্মীর `default_shift_id`।
3. দুটি ফিল্টার হাজিরা আর ছুটি — দুই query-তেই একই নিয়মে।
4. `summary`-তে `by_shift` ও `by_employment_type`: প্রতিটির present / late / absent / leave / half day / OT মিনিট।

**UI** (`AttendanceReport.tsx`, শুধু `reportType = 'daily'`)
5. ফিল্টারে **Shift** (`/attendance/shifts` থেকে) আর **Employee Type** (Monthly / Daily Labour / Shifting)।
6. স্ক্রিন নিজে যে "Absent/Missing" সারি বানায় (`generatedRows`, কর্মচারী তালিকা থেকে), সেগুলোকেও একই ফিল্টারে ছাঁকতে হবে — নাহলে Daily Labour নির্বাচন করলেও monthly কর্মীর absent সারি থেকে যাবে। কর্মচারী তালিকার API-তে `employment_type` ও `default_shift_id` আসে কি না আগে দেখে নিতে হবে।
7. **Group by**: None / Shift / Employee Type। নির্বাচন করলে তালিকার ওপরে ছোট মোটের টেবিল (দলের নাম, present, late, absent, leave, half day, OT ঘণ্টা)। Excel-এ এই টেবিল দ্বিতীয় sheet হিসেবে — `exportExcel`-এ একাধিক sheet-এর সুবিধা যোগ করতে হবে।
8. Help `attendance-daily-reports` হালনাগাদ, অনুবাদ, দুই check।

**টেস্ট (API):** `employment_type=daily` দিলে monthly কর্মীর সারি ও ছুটি আসে না; `shift_id` দিলে roster-এ ওই শিফটের দিনটাই আসে (নিয়ন্ত্রক শিফট: roster → policy → default)।

### ৩১.৩ Monthly Payable Summary By Employment Type

**কী দেখাবে:** এক মাসে Monthly, Daily Labour আর Shifting — প্রত্যেক দলের কর্মী সংখ্যা, Gross, কর্তন, Net, ওভারটাইম, মোট খরচ। হিসাব নতুন করে নয়, **বানানো বেতন শিট থেকে** — তাই বেতন শিটের সাথে টাকায় টাকায় মিলবে।

**API**
1. নতুন route `GET /api/hrms/salary-employment-type-summary` → `SalaryController::employmentTypeSalarySummary()`, `departmentSalaryCost()`-এর ধাঁচে: `month_id` (`MM-YYYY`), ঐচ্ছিক `branch_id`; `hrm_salary_payments` + চালু voucher (`main_trx_master.status = 1`); OT শিট আলাদা কলামে।
2. দল ধরা হবে `employment_type` দিয়ে। ⚠️ **সিদ্ধান্ত লাগবে:** কর্মীর ধরন মাঝে বদলালে কোন দলে যাবে — শিট বানানোর দিনের ধরন (শিটের history-তে `employment_type` লেখা থাকে; `SalaryController::apiSalarySheetUpdate` দেখুন) নাকি আজকের ধরন (`hrm_employees`)। প্রস্তাব: শিটে লেখা ধরন, না থাকলে আজকেরটা।
3. সাথে "এখনো বেতন হয়নি": প্রতিটি দলে সক্রিয় ও Payable কর্মী, যাঁদের এই মাসের শিট নেই — শুধু সংখ্যা, টাকা নয় (অনুমানের টাকা দেখানো হবে না)।
4. অনুমতি: Department Salary Cost-এর মতো `salary.sheet.view` (টাকার রিপোর্ট, হাজিরার নয়)।

**UI**
5. নতুন `src/components/modules/hrms/salary/EmploymentTypeSalarySummary.tsx`; বেতনের ট্যাবে Department Salary Cost-এর পাশে "Employment Type Summary"; route, `menuRoutes.ts`, `globalSearchItems.ts`।
6. ফিল্টার: Month, Branch, Load। টেবিল: Employee Type, Employees, Gross, Deduction, Net, Overtime, Total Cost, Not generated; নিচে মোট। প্রিন্ট (A4 portrait, প্যাডসহ) ও Excel।
7. অনুবাদ, help topic, দুই check।

**টেস্ট (API):** দুই ধরনের কর্মীর শিট বানিয়ে দলের যোগফল = শিটের মোট; বাতিল voucher-এর শিট গোনা হয় না; OT শিট Overtime কলামে, Gross-এ নয়।

### ৩১.৪ শুরুর আগে যে সিদ্ধান্ত লাগবে

1. **৩১.৩:** কর্মীর ধরন বদলালে শিটের দিনের ধরন নাকি আজকের ধরন (প্রস্তাব: শিটের)।
2. **৩১.১:** রিপোর্ট শুধু `employment_type = shifting` কর্মীদের, নাকি যাঁর roster আছে তাঁদের সবার (প্রস্তাব: roster যাঁর আছে সবার; নাম "Shift Roster Report")।
3. **৩১.১:** নতুন অনুমতি `hrm.attendance.roster.report.view`, নাকি বিদ্যমান `hrm.attendance.report.view` দিয়েই (প্রস্তাব: নতুন — অন্য রিপোর্টগুলোও আলাদা অনুমতিতে)।

### ৩১.৫ ডিপ্লয়

- API: `php artisan patch:add-unit-type` (নতুন অনুমতি), তারপর `php artisan route:clear`। নতুন টেবিল বা কলাম লাগবে না।
- কাজ শেষে §30-এর তালিকা থেকে ৪, ৫, ৬ নম্বর সরিয়ে "হয়ে গেছে"-তে নেওয়া।
