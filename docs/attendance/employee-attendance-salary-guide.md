# কর্মচারী এন্ট্রি → হাজিরা → বেতন (হাতে-কলমে)

**তারিখ:** ২৫ নভেম্বর ২০২৬ (হালনাগাদ ২০২৬-১২-০২)
**কে পড়বেন:** HR, হিসাব বিভাগ ও নতুন ব্যবহারকারী
**সম্পর্কিত:** `Hajira-Hatboi_Attendance-Hand-Note.docx` (হাজিরা ও বেতনের পূর্ণ হাতবই, ছবিসহ — আগের `salary-components-user-guide.docx` ও `salary-overtime-setup-guide.docx`-এর জায়গায়), `salary-components-how-it-works.md` (হিসাবের নিয়ম)

---

## ০. এক নজরে

```text
Designation / Department → Employee Entry → Attendance
      → Salary Components (একবার) → Salary Structures (একবার)
      → Employee-র Salary Revision (মাসে/বছরে) → Salary & Bonus Generate → Salary Generate (প্রতি মাসে)
      → Salary Reports (প্রিন্ট / পেমেন্ট)
```

মূল কথা: **বেতন কোনো ঘরে টাইপ করা অঙ্ক নয়** — এটা Employee-র salary revision আর ওই মাসের attendance থেকে সার্ভার হিসাব করে। তাই আগে হাজিরা, পরে Generate।

---

## ১. Employee Entry (HRM → Employees → **+ Employee**)

তিনটি ধাপ:

### ক) Personal Information
নাম (ENG | বাংলা), পিতার নাম, NID, জন্মতারিখ, মোবাইল, ঠিকানা, Card No ইত্যাদি।

### খ) Employment & Attendance
Joining Date, Designation, Department, Grade, Branch, **Status**, **Attendance Type** (Monthly Employee / Daily Labour / Shift Based Employee), **Attendance Policy**, **Default Shift**, **Show in Attendance Register**, Overtime Eligible, Standard Work Minutes, Device Code (face terminal — ফেস টার্মিনাল ব্যবহার করলে)।

- Attendance Policy খালি রাখলে কর্মীর Attendance Type-এর সক্রিয় policy ধরা হয় (হালনাগাদ ২০২৬-১২-০২)।
- Branch বদলালে কর্মীকে পুরোনো Branch-এর ফেস মেশিন থেকে সরিয়ে দেওয়া হয় (ম্যাপিং বন্ধ হয়, মোছে না)।

### গ) Salary & Payroll

| ঘর | কাজ |
|---|---|
| **Is Payable?** | `Not Payable` হলে কোনো বেতন শিটে আসবে না |
| Basic Salary | পুরোনো শিটের মাসিক মূল বেতন |
| House Rent / Medical Allowance | সংরক্ষিত থাকে; পুরোনো হিসাবে আলাদা পে হয় না, নতুন হিসাবে pay head হলে revision থেকে আসে |
| Others Allowance | পুরোনো মাসিক শিটে **Mobile Bill** কলাম হিসেবে দেখায় |
| Daily Wage | দৈনিক কর্মীর এক দিনের মজুরি |
| OT Rate | ঘণ্টাপ্রতি ওভারটাইম রেট — OT = (OT মিনিট ÷ ৬০) × রেট |
| Loan Deduction / Others Deduction | ঋণ ও অন্যান্য কর্তনের ঘর (শিটের Loan Ded. অবশ্য বাকি ঋণ থেকেই বসে) |
| Salary Sheet Serial Number | শিটে SL/ক্রম; না দিলে Branch ও কর্মীর ক্রমে বসে |

দুটো শর্ত (দুটোই Employment & Attendance ধাপে দেখা যায়): **Status = Active** আর **Show in Attendance Register (হাজিরা খাতায় দেখান) = Yes** — নইলে Salary Generate-এর তালিকায় আসবে না।

---

## ২. Attendance (HRM → Attendance)

### সেটিংস (একবার)
Attendance Settings: shift, সাপ্তাহিক ছুটির দিন, সরকারি/উৎসবের ছুটি, late/early-out কর্তনের নিয়ম; ফেস টার্মিনাল হলে Attendance Devices।

### প্রতিদিনের এন্ট্রি
- **হাজিরা খাতা** (আগে Manual Attendance) ট্যাব — মেশিনের আর হাতের সব হাজিরা; কর্মী অনুযায়ী তারিখ, in/out, status, OT মিনিট।
- status: `present` / `late` / `early_out` / `half_day` / `leave` / `absent` / `holiday` / `weekly_holiday`
- **Leave Applications** — paid / unpaid ছুটি। অনুমোদন করতে আলাদা অনুমতি লাগে: `hrm.leave.approve` (হালনাগাদ ২০২৬-১২-০২)।
- **Leave Balance** ট্যাব (Attendance-এর ট্যাবে, নতুন) — বছরে প্রতিটি কর্মী ও ছুটির ধরন অনুযায়ী কোটা, নেওয়া বেতনসহ দিন আর বাকি দিন।
- হাজিরা অনুমোদনের অনুমতি `hrm.attendance.approve`; যিনি এন্ট্রি দিয়েছেন তিনি (admin ছাড়া) নিজের এন্ট্রি অনুমোদন করতে পারেন না।
- একই কর্মীর একই দিনে আবার এন্ট্রি দিলে সফটওয়্যার জিজ্ঞেস করে আগেরটা বদলাবে কি না — চুপচাপ বদলায় না।
- **মাস লক:** কোনো কর্মীর কোনো মাসের বেতন শিট (চালু ভাউচারসহ) তৈরি হলে ওই কর্মীর ওই মাসের হাজিরা আর বদলানো যায় না (এন্ট্রি, সংশোধন, মুছে ফেলা, মেশিনের পাঞ্চ — সব)। শিট মুছলে/বাতিল করলে মাস আবার খোলে।
- ডিভাইসের পাঞ্চ এলে **Unmatched Punches** থেকে কর্মীর সঙ্গে মিলিয়ে দিন।

### বেতনে যেভাবে ঢোকে

| হাজিরা | বেতনে গোনা |
|---|---|
| present / late / early_out | ১ দিন (দেরি বা আগে বেরোলেও উপস্থিত) |
| half_day | ০.৫ দিন |
| leave / paid leave / holiday | payable দিন (মাসিক বেতন ভাগ হয় না), কিন্তু per-day খাতে গোনা হয় না |
| unpaid leave / absent | কর্তন (Attendance Deduction) |
| Per-day খাত (Lunch, Mid Day Meal) | শুধু **উপস্থিত দিন** × রেট |

⚠️ Attendance শুধু **যতদিন এন্ট্রি হয়েছে** ততদিন পর্যন্ত গোনা হয় — তাই **মাস শেষে পুরো মাসের এন্ট্রি দিয়ে** তবেই Generate করুন। Per-day খাত থাকলে attendance এন্ট্রি না থাকলে Generate থেমে কর্মচারী ও খাতের নাম জানাবে (০ বা পুরো মাস ধরে নেবে না)।

---

## ৩. Salary Components ও Salary Structures (একবার)

### Salary Components (HRM → Salary Setup → Salary Components)
প্রতিটি খাত একবার তৈরি করুন:
- `Code` (যেমন `lunch_bill`) — Save-এর পর বদলায় না
- Earning / Deduction, Calculation: **Fixed / Percent / Per day / System**
- Per day হলে **Per-day Rate**, রাউন্ডিং, Include in Gross, ক্রম

### Salary Structures (Salary Structures)
কাঠামো = টেমপ্লেট — কোন কোন খাত একটি বেতনে থাকবে (যেমন "Staff", "Worker")। Available pay heads থেকে + করে খাত যোগ করুন; প্রতিটির ডিফল্ট অঙ্ক, prorate, ক্রম ঠিক করুন। মনে রাখুন: কাঠামো বদলালে কারো চলতি বেতন বদলায় না।
- নাম আর বিবরণ বাংলাতেও লেখা যায়; বাংলা ভাষায় তালিকা, Grade-এর ড্রপডাউন ও Salary History-তে বাংলা নাম দেখায়।
- একই পাতায় **বেতনের নতুন পদ্ধতি** (components engine) শাখাভিত্তিক চালু/বন্ধের সুইচ।

### Grade → Salary Structure
- Grade ফর্মে একটি Salary Structure বেছে দিন। খাত আসে কাঠামো থেকে; অঙ্ক কাঠামোর ডিফল্ট, পরে প্রতিজনের আলাদা করা যায়। কাঠামোয় অঙ্ক ফাঁকা/০ হলে কর্মীর নিজের অঙ্কই থাকে।
- কর্মীর Grade বদলালে পরের মাসের ১ তারিখ থেকে নিজে থেকে নতুন revision; নতুন কর্মী Grade সহ যোগ হলে চলতি মাস থেকে।
- Grade ফর্মের **Apply to employees** — ওই Grade-এর সবার জন্য একটি মাস থেকে কাঠামো বসায়।
- **Grade না থাকলে বেতন আগের মতোই** — কর্মীর নিজের অঙ্ক থেকে।

---

## ৪. কর্মীর বেতন ঠিক করা (Salary Revision)

Employee → **Edit** → Salary & Payroll ধাপ → নিচের খাত প্যানেল:

1. **Structure** নির্বাচন করুন (খাতগুলো নেমে আসবে) অথবা Available pay heads থেকে একটি একটি করে যোগ করুন।
2. প্রতিটি খাতে অঙ্ক দিন — **per-day খাতে এক দিনের রেট**।
3. Branch-এ "মোট বেতন ভাগ করবেন?" চালু থাকলে: মোট বেতন লিখে **ভাগ করুন** → খাদ্য/চিকিৎসা/যাতায়াত বাদ দিয়ে Basic, তার % দিয়ে House Rent বসে যায়।
4. **Effective From** = মাস (বেতন সবসময় ওই মাসের ১ তারিখ থেকে), তারপর **Save Revision**।

- নতুন revision আগেরটাকে বন্ধ করে। যে revision থেকে এখনো কোনো বেতন শিট হয়নি সেটা **Edit** বা **বাতিল (Cancel)** করা যায় — বাতিল হলে আগের revision আবার চালু হয়; কর্মীর একমাত্র revision বাতিল হয় না। শিটে উঠে যাওয়া revision বদলানো যায় না — বাড়াতে/কমাতে নতুন revision দিন।
- Revision-এ রাখা **Deduction** খাতও (যেমন Provident Fund, Other Deduction) প্রতি মাসে কাটা হয়, নিজের কলামে। **Percent** খাত = Basic-এর % (হালনাগাদ ২০২৬-১২-০২)।
- নিচের Salary history-তে দেখা যায় কে কোন মাস থেকে কত পেয়েছে।
- Per-day খাতের রেট Monthly Gross-এ যোগ হয় না — Generate-এ উপস্থিত দিন দিয়ে হিসাব হয়।

---

## ৫. Salary Generate (প্রতি মাসে)

HRM → **Salary & Bonus Generate** → **Salary Generate** ট্যাব:

1. Branch (+ চাইলে Designation Level), শিটের ধরন **Monthly Salary / Overtime Salary**, **Month** → **Search**।
2. তালিকায় আসে: সক্রিয় + Payable + হাজিরা খাতায় দেখান চালু, এবং এই/পরের মাসে আগে বেতন হয়নি এমন কর্মী।
   - **Monthly Salary** শিটে Monthly Employee ও Shift Based Employee; **Overtime Salary** (Daily Basis) শিটে সব Daily Labour আর OT-eligible কর্মী। যে Branch-এ ওভারটাইম মাসিক বেতনের সঙ্গে দেওয়া হয়, সেখানে Overtime শিটে শুধু Daily Labour আসে (হালনাগাদ ২০২৬-১২-০২)।
   - মাসে একটিও payable দিন না থাকলে বেতন ০; Revenue Stamp কখনো নিট বেতন ঋণাত্মক করে না।
3. মিলিয়ে দেখুন: Basic/Mobile Bill কর্মদিবস অনুযায়ী ভাগ, Attendance Deduction, Loan Ded. (বাকি ঋণ আগে থেকে বসা, বদলানো যায়), Net Salary সঙ্গে সঙ্গে বদলায়।
   - সারি টেনে (drag) ক্রম বদলানো যায়; কাউকে বাদ দিতে Action-এর ট্র্যাশ → নিশ্চিত করুন (শিট তৈরি না হওয়া পর্যন্ত কিছুই মোছেনা)।
4. **Salary Generate** চেপে নিশ্চিত করুন।

Voucher হয় তিন লাইনে: Salary A/C (Dr), Accounts Payable (Cr), Staff Loan (Cr)।

> Branch Settings → Payroll → **"পে-হেড থেকে বেতন?"** চালু থাকলে প্রতিটি খাতের আলাদা কলাম আসে (per-day খাত সহ)। বন্ধ থাকলে পুরোনো শিট — শুধু Basic + Mobile Bill।

---

## ৬. Salary Reports (HRM → Salary Reports → Salary Reports ট্যাব)

তৈরি হওয়া শিট থেকে: **Print/PDF** (বাংলা ডিজিটে; per-day খাতে "১৯ দিন × ৫০"), **Update** (পেমেন্ট), **Excel**, আর **Payment**।

শিট ফ্রোজেন: পরে খাতের নাম বা রেট বদলালেও পুরোনো পে-স্লিপ/রিপ্রিন্ট বদলায় না।

- প্রিন্টে **নাম এবং পদবী** এক কলামে — নাম উপরে, পদবী নিচে।
- **নিজের নকশায় প্রিন্ট:** Settings → Paper Layout → Paper = **বেতন শিট** → Start from = **Salary Sheet (Bangla)** (সব শিরোনাম বাংলায়) বা Standard Salary Sheet → Save। সেভ থাকলে Print এই নকশায় ছাপে, না থাকলে আগের মতো। ওভারটাইম শিট আগের মতোই।
  - কলামে **Group heading** (পাশাপাশি কলামের যৌথ শিরোনাম, যেমন "কর্তন"), **Vertical heading** (নাম ৯০° খাড়া), **Vertical text** (ভেতরের লেখা ও মোটও খাড়া)।
  - **নিজস্ব ফরম্যাট** কলামে এক ঘরে একের নিচে আরেক: `{name}` / `{designation}` / `{card_no}` / `{grade}`; তালিকায় নেই এমন খাতও কোড দিয়ে, যেমন `{mobile_bill}`।
  - অন্য কলাম: গ্রেড, মাসের দিন, কর্মদিবস, উপস্থিত/অনুপস্থিত/ছুটি নেওয়া দিন, ছুটির দিন, প্রতিটি খাত, মোট কর্তন, নিট বেতন, স্বাক্ষর। টাকায় কমা বসে; শেষ পাতায় সর্বমোট সারি।
  - আগে সেভ করা নকশা নিজে থেকে বদলায় না — নতুন সুবিধা পেতে Start from আবার নিয়ে Save।
- প্যাডে বাংলা ভাষায় শাখা ও কোম্পানির বাংলা ঠিকানা আসে।

### হাজিরা বোনাস (Attendance Bonus) — সব বা কিছুই না
- মাসে একদিনও অনুপস্থিত, grace-এর পরে late, early out, half day, বেতন ছাড়া ছুটি, বা মাসের ১ তারিখের পরে যোগদান — বোনাস পুরোটা বাদ। বেতনসহ ছুটিতে বাদ যায় না। বাদ গেলে Generate-এ বোনাসের নিচে লাল লেখায় কারণ।
- **অফিস-ঘোষিত হাফ ডে:** Attendance Setup → Holiday-তে ধরন **Declared Half Day (working day)**। সেদিন হাফ ডে হলে **পুরো দিনের বেতন**, বোনাসও কাটে না; দিনটা ছুটি নয়, কর্মদিবস।
- Attendance Bonus খাতের হিসাবের ধরন সবসময় **Fixed**: অঙ্কটা পুরো মাসের বোনাস, দিনের রেট নয়। সফটওয়্যার খাতটা নিজেই Fixed বানায়, আর Salary Components-এ Per day নির্বাচন করলে Save হয় না। (১ ডিসেম্বর ২০২৬-এর আগে খাতটা Per day হিসেবে তৈরি হতো; `patch:add-unit-type` সেগুলো নিজে থেকেই Fixed করে দেয়, কারো বোনাসের অঙ্ক বদলায় না।)
- একই মাসের বেতন আবার Generate করলে আগের run-টাই আবার ব্যবহার হয় (আগে "Something went wrong" আসত)।

---

## ৭. প্রথমবারের চেকলিস্ট

1. Branch Settings-এ Payroll টগল ঠিক করুন (পে-হেড হিসাব চাইলে চালু)।
2. Designation / Department তৈরি করুন।
3. Salary Components-এ দরকারি খাত (per-day হলে রেট সহ)। Attendance Bonus-এ পুরো মাসের বোনাসের অঙ্ক দিন, দিনের রেট নয়।
4. একটি Structure বানান (অন্তত Basic)।
5. Grade ব্যবহার করলে: Grade ফর্মে Structure বেছে **Apply to employees**।
6. Employee-র তিন ধাপ পূরণ — Payable, হাজিরা খাতায় দেখান, Serial নিশ্চিত করুন।
7. চলতি মাসের attendance পুরোটা এন্ট্রি করুন।
8. Edit → খাত প্যানেল → Revision → Save (Grade থেকে এলে শুধু মিলিয়ে দেখুন)।
9. নিজের নকশায় প্রিন্ট চাইলে: Settings → Paper Layout → বেতন শিট → Save।
10. Salary & Bonus Generate → Salary Generate → যাচাই → Generate → Salary Reports।

---

## ৮. সাধারণ ভুল ও সমাধান

| যা দেখছেন | কারণ | কী করবেন |
|---|---|---|
| কর্মী Generate-এর তালিকায় নেই | Payable/হাজিরা খাতায় দেখান বন্ধ, ভুল শিটের ধরন (Daily Labour শুধু Overtime শিটে), অন্য Level, বা বেতন আগেই তৈরি | Employee তথ্য ও ফিল্টার মিলিয়ে দেখুন |
| "Attendance has not been summarised yet…" | ওই মাসের attendance এন্ট্রি নেই, কিন্তু per-day খাত আছে | আগে হাজিরা এন্ট্রি/সামারি করুন, তারপর আবার Search |
| "Salary already generated…" | এই/পরের মাসে কারো বেতন আগেই তৈরি | আবার Search করুন; তালিকা থেকে সে বাদ পড়বে |
| Per-day খাতের টাকা অপ্রত্যাশিত | রেট না দিয়ে মাসিক অঙ্ক লেখা হয়েছে | Edit → খাত প্যানেলে এক দিনের রেট দিন, নতুন revision Save |
| Salary Sheet-এ খাতভিত্তিক কলাম নেই | Branch পুরোনো ইঞ্জিনে | Branch Settings → Payroll → "পে-হেড থেকে বেতন?" চালু করুন |
| Effective From-এ তারিখ দেওয়া যায় না | বেতন সবসময় মাসের ১ তারিখ থেকে | শুধু মাস নির্বাচন করুন |
| হাজিরা বদলাতে গেলে "locked" বার্তা | ওই কর্মীর ওই মাসের বেতন শিট তৈরি হয়ে গেছে | দরকার হলে শিট মুছে/বাতিল করে তবে হাজিরা বদলান |
