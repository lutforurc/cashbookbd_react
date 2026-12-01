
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
7. Update monthly attendance summary and salary integrationattendance-management-update.md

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

## 30. কাজের অবস্থা — কী হয়েছে, কী বাকি (২০২৬-১২-০১, কোড যাচাই করে)

যাচাই: API `cashbook_api` (Hrms controllers, `app/Services/Hrms/*`, routes), UI `src/components/modules/hrms/attendance/*`।

### ✅ হয়ে গেছে

| বিষয় | কোথায় |
|---|---|
| `hrm_employees`-এ `employment_type`, `attendance_policy_id`, `default_shift_id`, `overtime_eligible`, `daily_wage`, `ot_rate` | `Employee` model, `EmployeeController` (default `monthly`) |
| Attendance Policy (`hrm_attendance_policies`) | `AttendanceManagementController::policyList/Store/Update`, Attendance Setup স্ক্রিন |
| Shift (night shift, `night_cutoff_minutes`, `break_start/end`) | `shiftStore/Update`, `AttendanceShift`, `AttendanceTimesCalculator` |
| Security guard roster (`hrm_employee_shift_rosters`) | `shiftRosterList/Store/Update`; পাঞ্চ ও হাতের এন্ট্রি দুই জায়গাতেই roster → default shift (`AttendanceShift::resolveShiftId`) |
| Weekly holiday, Holiday calendar (half day holiday সহ) | `weeklyHoliday*`, `holiday*`, `AttendanceCalendar`, Holiday Calendar Report |
| Leave type, balance, application/approval, sandwich leave, unpaid leave | `leaveType*`, `leaveApplication*`, `sandwichLeaveDays`, `syncLeaveBalanceUsage` |
| হাজিরা খাতা (আগের Manual Attendance): একক/বাল্ক এন্ট্রি, approve, delete, bulk clear, audit history | `/api/hrms/attendance/entries/*`, `AttendanceEntries.tsx`, `AttendanceAuditHistory.tsx` |
| Late / early out / half day / absent হিসাব, মাসিক summary (লক করা মাস) | `statusForDate`, `monthlySummary`, `lockedSummaryMonth` |
| OT ও পে নিয়ম (§29.12) | `/api/hrms/attendance/rules` |
| Salary integration: monthly ও daily labour আলাদা sheet, absent/unpaid leave/late কাটা, OT, attendance bonus | `SalaryController::attendanceSummariesForSalary()`, Salary Sheet |
| রিপোর্ট: Attendance, Employee-wise, Monthly Matrix (প্রিন্ট), Branch summary, Overtime (প্রিন্ট), Exception, Holiday calendar, Unmatched punches | `hrms/attendance/*Report*.tsx` |
| ফেস মেশিন (ADMS/PUSH), কর্মচারী সিঙ্ক, analytics, ডিভাইস health | বিস্তারিত `face-attendance-adms.md` §১২–১৪ |

### ⏳ বাকি / হয়নি

1. **Excel export** — attendance রিপোর্টগুলোতে শুধু প্রিন্ট/PDF; Excel নেই (Phase 2-এর তালিকায় ছিল)।
2. **মোবাইল পাঞ্চ ও GPS attendance** (Phase 3) — হয়নি। মোবাইল অ্যাপে শুধু HRM ফর্ম আছে, পাঞ্চ নেই।
3. **Overtime Approval Report** (§29.10-এর ৫ নম্বর) আলাদা রিপোর্ট হিসেবে নেই; Overtime Report-ই এখন একমাত্র।
4. **Security Guard Roster Report** (§29.10-এর ৩ নম্বর) আলাদা রিপোর্ট নেই; roster শুধু Setup-এর তালিকায় দেখা যায়।
5. **Shift-wise / Employment type-wise attendance report** — আলাদা রিপোর্ট নেই (Salary sheet-এ type ফিল্টার আছে)।
6. ফেস মেশিনের বাকি কাজ (মোবাইলে বোতাম ভাঙা, লোকাল DB পরিষ্কার, `phpunit.xml` memory, Time Rule লাইভে পাঠানো, ৩০ মিনিট সেটিং, মুখ কপি) — `face-attendance-adms.md` §১৪।
