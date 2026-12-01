# ফেস হাজিরা (ADMS / PUSH) — চালু করার নির্দেশিকা

**তারিখ:** ২০২৬-১১-১৯ (সর্বশেষ হালনাগাদ: ২০২৬-১২-০১ — কোড যাচাই ও বাকি কাজ; দেখুন §১৩ ও §১৪)
**ডিভাইস:** ZKTeco SenseFace 7B (ADMS সাপোর্ট করে)
**পাইলট:** `nibirnirmandb`, এক ব্রাঞ্চ
**সিদ্ধান্ত:** দিনের প্রথম পাঞ্চ = ঢোকা, শেষ পাঞ্চ = বের হওয়া; সারি `pending` থাকে, অ্যাডমিন অনুমোদন করেন।

---

## ১. কীভাবে কাজ করে

```
[SenseFace 7B, ব্রাঞ্চে]
   │  মুখ চেনে (template ডিভাইসেই থাকে)
   │  POST /api/iclock/cdata?SN=<serial>&table=ATTLOG
   │     1001 <TAB> 2026-11-17 08:58:00 <TAB> 0 <TAB> 15
   ▼
[cashbook_api]
   │ 1. serial_no মিলিয়ে ডিভাইস চেনে (না মিললে 403)
   │ 2. hrm_attendance_punches-এ কাঁচা পাঞ্চ (unique: device + code + সময়)
   │ 3. device_employee_code → কর্মচারী (ম্যাপিং, নাহলে hrm_employees.device_employee_code)
   │ 4. দিনের সব পাঞ্চ থেকে সারি নতুন করে: first = in, last = out
   │    (প্রথম পাঞ্চের ৩০ মিনিটের মধ্যের পাঞ্চ একই আগমন — Out নয়; §১৩)
   │    একই হিসাব (AttendanceTimesCalculator), attendance_source='biometric',
   │    approval_status='pending'
   ▼
[হাজিরা খাতা, রিপোর্ট, বেতন]  — আগের মতোই
```

⚠️ মুখের ছবি বা টেমপ্লেট সার্ভারে আসে না। `ATTPHOTO` পাঠালেও সংরক্ষণ করা হয় না।

**রাতের শিফট (মধ্যরাত পার):** ২২:০০–০৬:০০-এর মতো শিফট **যে সন্ধ্যায় শুরু হয়েছে সেই দিনের** কাজ। ২১:৫৫-এ ঢুকে ২০ তারিখ ০৬:০৫-এ বেরোলে সারি ১৯ তারিখের, `in` ২১:৫৫ আর `out` ২০ তারিখ ০৬:০৫। শিফটের শেষ সময়ের ৪ ঘণ্টা পর্যন্ত সহনশীলতা ধরা হয়, আর আগের দিনটাও মধ্যরাত-পার হওয়া শিফট হতে হবে — নাহলে দিনের শিফটের ০৬:০৫ পাঞ্চ নিজের দিনেই থাকে।

---

## ২. ডেটাবেস

পাঁচটি টেবিল জড়িত। **কাঁচা পাঞ্চ কখনো মোছে না** — সেটাই প্রমাণ।

| টেবিল | কী রাখে |
|---|---|
| `hrm_attendance_devices` | নিবন্ধিত টার্মিনাল: `device_name`, `serial_no`, `branch_id`, `status`, `comm_key`, `firmware`, `last_seen_at`, `last_sync_at` |
| `hrm_attendance_device_employees` | ডিভাইস কোড → কর্মচারী ম্যাপিং (`device_employee_code`, `employee_id`, `status`) |
| **`hrm_attendance_punches`** | ডিভাইসের পাঠানো প্রতিটি কাঁচা পাঞ্চ |
| `hrm_attendance_entries` | ওই পাঞ্চ থেকে বানানো দিনের হাজিরা (in/out/দেরি/ওভারটাইম/অনুমোদন) |
| `hrm_attendance_device_commands` | ডিভাইসের জন্য জমা কমান্ড (ঘড়ি সিঙ্ক, পাঞ্চ টানা, মুখ মোছা) |

### `hrm_attendance_punches`

| কলাম | কাজ |
|---|---|
| `device_id`, `device_employee_code` | কোন টার্মিনালে কোন কোড |
| `employee_id` | ম্যাপ করা কর্মচারী; অচেনা কোডে `NULL` (Unmatched) |
| **`punch_at`** | **ডিভাইসের ঘড়ির সময়** — অফলাইনে জমে থাকা পাঞ্চও সঠিক সময়ে বসে |
| **`received_at`** | সার্ভারে কখন পৌঁছাল (ব্যাকফিল ও ঘড়ির ব্যবধান ধরার জন্য) |
| `verify_mode`, `status_code` | ডিভাইসের নিজের verify ও status কোড |
| `raw` | ডিভাইস যে লাইনটা হুবহু পাঠিয়েছে |
| `processed_at` | সর্বশেষ কখন দিনের সারি তৈরি হয়েছে |

`UNIQUE (device_id, device_employee_code, punch_at)` — একই পাঞ্চ দুবার এলে একবারই জমে।

**"Punches Kept" সংখ্যাটা কোথা থেকে:** `hrm_attendance_punches`-এ প্রতি ডিভাইসের `COUNT(*)`-এর যোগফল।

```sql
SELECT device_employee_code, punch_at, received_at, verify_mode, raw
FROM hrm_attendance_punches
WHERE device_id = 4
ORDER BY punch_at;
```

### স্কিমা চালানোর তিন পথ (সবই একই ফল, idempotent)

```bash
php artisan migrate                      # নতুন ইনস্টল
php artisan patch:attendance-devices     # শুধু এই স্কিমা
php artisan patch:add-unit-type          # ক্লায়েন্টের স্বাভাবিক ডিপ্লয় — এটাও চলে
```

---

## ৩. ডিভাইস কী পাঠায়, কী পাঠায় না

ADMS "PUSH"-এ ডিভাইস একটা টেক্সট লাইন পাঠায় — ট্যাব দিয়ে আলাদা ঘর:

```
1001	2026-11-17 08:58:00	0	15
```

| ঘর | মানে | উদাহরণ |
|---|---|---|
| ১ | **PIN / device employee code** — ডিভাইসে যে আইডি দিয়ে মুখ enroll করা | `1001` |
| ২ | **সময়** — ডিভাইসের ঘড়ি অনুযায়ী | `2026-11-17 08:58:00` |
| ৩ | **status** — ০ = ঢোকা, ১ = বের হওয়া | `0` |
| ৪ | **verify** — কী দিয়ে চেনা হলো | `15` |

`verify` কোড ZKTeco-র নিজের রীতি (সাধারণত ১৫ = মুখ, ১ = আঙুল, ৪ = কার্ড) — আমরা এটা **যেমন আছে তেমনই** রাখি, তার ভিত্তিতে বেতন ঠিক করি না।

এর বাইরে:

- **হ্যান্ডশেকে** ডিভাইস `SN`, `pushver`, `language`, `options` পাঠায় — serial দিয়েই ডিভাইস চেনা হয়।
- **`OPERLOG`** (ডিভাইসের নিজের লগ) ও **`ATTPHOTO`** (ছবি) এলে `OK` বলে এগিয়ে যাই — **সংরক্ষণ করি না**।
- **পাঠায় না:** কর্মচারীর নাম, employee_id, মুখের ছবি বা template। শুধু নিজের দেওয়া কোডটাই পাঠায় — তাই কোড → কর্মচারী ম্যাপিং লাগে।
- কোনো লাইনের সময় পড়া না গেলে (বা PIN খালি) সেটি বাদ যায় এবং `laravel.log`-এ লেখা থাকে।

---

## ৪. ডিভাইসে সেটিং

ডিভাইসের পর্দায়: **Menu → Comm → Cloud Server / ADMS**

| ঘর | মান |
|---|---|
| Server Address | `https://<client-domain>/api/iclock/cdata` (বা শুধু হোস্ট, পোর্ট আলাদা) |
| Server Port | `443` (HTTPS) / `80` (HTTP) |
| Communication | ADMS (Push) |
| HTTPS | চালু — সার্টিফিকেট বৈধ হতে হবে (Let's Encrypt চলবে) |
| Comm Key | ডিভাইসে দিলে সফটওয়্যারের `Comm Key` ঘরেও একই |

⚠️ কিছু পুরনো ফার্মওয়্যার শুধু HTTP পাঠায়। কেনার/বসানোর আগে দেখে নিন।

### push 3.x ফার্মওয়্যার (যেমন SenseFace 7B, PushVersion `Ver 3.1.x`)

- Server Address-এ শুধু হোস্ট/IP দিন (যেমন `192.168.0.106`), পথ নয়। ডিভাইস নিজেই `/iclock/cdata` জুড়ে দেয়, তাই সার্ভার `/iclock/*` (রুট) আর `/api/iclock/*` দুই জায়গাতেই উত্তর দেয়।
- ডিভাইস ক্রম: `GET cdata` → `POST registry` → `push` → প্রতি ~৫ সেকেন্ডে `getrequest`।
- পাঞ্চ আসে `table=rtlog` হয়ে (`time=…\tpin=…`), ATTLOG নয়। `pin=0` হলো দরজা/অ্যালার্মের ঘটনা, বাদ পড়ে।
- জমে থাকা রেকর্ড আসে `table=tabledata&tablename=X&count=N`। উত্তর অবশ্যই `X=N`, শুধু `OK` দিলে ডিভাইস একই রেকর্ড বারবার পাঠায় আর পেছনের পাঞ্চ আটকে যায় (মুখের ছবি `biophoto` গ্রহণ করা হয়, রাখা হয় না)।
- **Pull Punches** এই ফার্মওয়্যারে `DATA QUERY tablename=transaction,fielddesc=*,filter=*` পাঠায়, উত্তর আসে `/iclock/querydata`-তে। কোন ফর্ম যাবে তা ঠিক হয় ডিভাইসের `firmware` ঘর থেকে, যা registry-র সময় লেখা হয়। ack-এ `Return=27` মানে ২৭টা রেকর্ড, ত্রুটি নয়।
- ⚠️ সার্ভারে PHP-র temp ফোল্ডার লেখার যোগ্য হতে হবে। না হলে বড় POST (ছবি, ~৫০ KB) ফেলে দেয়, উত্তরে HTML warning মেশে, আর queue আটকে যায়।

কোন সার্ভারে যাচ্ছে তা দেখতে ডিভাইসের **Menu → Comm → Cloud Server**-এর লগ, আর সার্ভারে `storage/logs/laravel.log`-এ `ADMS attendance received` লাইন।

---

## ৫. স্ক্রিন

- **HRM → Attendance → Attendance Devices** (`hrm.attendance.setup.view`)
  - ডিভাইস নিবন্ধন, স্টেটাস, শেষ কখন যোগাযোগ
  - **Offline** (১৫ মিনিট যোগাযোগ নেই) ও **Clock … behind/ahead** (ডিভাইসের ঘড়ি মিলছে না) — লাল সতর্কতা
  - **Users** আইকনে কর্মচারী ম্যাপিং; প্রতি সারিতে **Edit** (কোড বা কর্মচারী সংশোধন), **Unmap** (সফটওয়্যারে ম্যাপিং বন্ধ) ও **Delete on Device** (ডিভাইস থেকে মুখ মোছার কমান্ড)
    ⚠️ **Edit হলো সংশোধন, হাতবদল নয়** — সেই কোডের আগের পাঞ্চগুলোও নতুন কর্মচারীর নামে চলে যায়, তাঁর দিনগুলো আবার তৈরি হয়; পুরনো কর্মচারীর যে সারির আর কোনো পাঞ্চ-প্রমাণ থাকে না, সেটি (pending থাকলে) মুছে যায়। Approved সারি হাতের সিদ্ধান্ত, তাই থাকে।
  - **Punches** আইকনে কাঁচা পাঞ্চ, **Sync Clock**, **Pull Punches**, **Rebuild Days**, আর Command History
- **HRM → Attendance → Unmatched Punches** (`hrm.attendance.view`)
  টার্মিনালে আছে কিন্তু কোনো কর্মচারীর সাথে মেলা হয়নি — এমন কোড। ম্যাপ করলে পুরনো দিনগুলোও তৈরি হয়।
- **হাজিরা খাতা** (Attendance Register, আগের নাম Manual Attendance)-এ **Source** কলাম: `Face` / `Manual` (যাদের ওই দিনে এন্ট্রি নেই, তাদের `—`)।
- কর্মচারী ফর্মে **Device Code (face terminal)** ঘর।

### ডিভাইস সেটিংস (Devices → Device Settings ট্যাব)

⚠️ একই দুটি সেটিং **Setup → Branch List → Edit → Face Attendance** ধাপেও আছে — সেটাই শাখার নিয়মের জায়গা; ডিভাইস স্ক্রিনের ট্যাবটি দৈনন্দিন ব্যবহারের শর্টকাট। দুটোই একই API পড়ে/লেখে, তাই একটি বদলালে অন্যটাতেও দেখা যায়।

| সেটিং | মানে |
|---|---|
| **Auto-approve device punches** | হ্যাঁ → পাঞ্চ আসার সাথে সাথে অনুমোদিত, আসল অবস্থাসহ (present / late / half day); না → pending, অ্যাডমিন অনুমোদন করবেন |
| **Keep punches for (days)** | ০ = চিরকাল; সংখ্যা দিলে তার বেশি পুরনো **কাঁচা পাঞ্চ** রাতে মুছে যায় (`attendance:prune-punches`, ০২:৩০) — দিনের হাজিরা মুছবে না |

সেটিং ব্রাঞ্চভিত্তিক; ব্রাঞ্চের নিজের উত্তর না থাকলে কোম্পানির উত্তর, তাও না থাকলে ডিফল্ট (auto-approve বন্ধ, retention ০)।

- **একই কর্মচারী একাধিক টার্মিনালে:** ম্যাপিং তালিকায় **Copy** চাপলে সেই কোড ও কর্মচারী ব্রাঞ্চের অন্য সব ডিভাইসে বসে। ⚠️ মুখ/template যায় না — প্রতিটি টার্মিনালে মুখটি নিজে enroll করতে হবে।
- **সার্ভার থেকে enrollment:** ইচ্ছাকৃতভাবে নেই (বায়োমেট্রিক ডেটা সার্ভারে না রাখার নীতি)।

---

## ৬. API

| Method | Path | Auth |
|---|---|---|
| GET/POST | `/api/iclock/cdata` | নেই — serial দিয়ে |
| GET/POST | `/api/iclock/getrequest` | নেই — serial দিয়ে |
| GET/POST | `/api/iclock/devicecmd` | নেই — serial দিয়ে |
| GET/POST | `/api/iclock/ping`, `/api/iclock/registry` | নেই — serial দিয়ে |
| GET | `/api/hrms/attendance/devices` | Sanctum |
| POST | `/api/hrms/attendance/devices/store` | Sanctum |
| POST | `/api/hrms/attendance/devices/update/{id}` | Sanctum |
| POST | `/api/hrms/attendance/devices/status/{id}` | Sanctum |
| GET | `/api/hrms/attendance/devices/{id}/employees` | Sanctum |
| GET | `/api/hrms/attendance/devices/{id}/punches` | Sanctum |
| GET | `/api/hrms/attendance/devices/{id}/commands` | Sanctum |
| POST | `/api/hrms/attendance/devices/{id}/command` | Sanctum |
| POST | `/api/hrms/attendance/devices/{id}/map` | Sanctum |
| POST | `/api/hrms/attendance/devices/map/update/{id}` | Sanctum |
| POST | `/api/hrms/attendance/devices/map/delete/{id}` | Sanctum |
| GET | `/api/hrms/attendance/unmatched-punches` | Sanctum |
| POST | `/api/hrms/attendance/unmatched-punches/assign` | Sanctum |
| POST | `/api/hrms/attendance/punches/rebuild` | Sanctum |

ADMS route-এ throttle `240/মিনিট`।

### কমান্ড (getrequest / devicecmd)

ডিভাইসে সরাসরি ঢোকা যায় না — কমান্ড `hrm_attendance_device_commands`-এ জমা থাকে, ডিভাইস পরের বার `getrequest` করলে `C:<id>:<command>` আকারে পায়, আর `devicecmd`-এ `ID=..&Return=0&CMD=..` দিয়ে উত্তর দেয়।

| কাজ | কমান্ড |
|---|---|
| ঘড়ি সিঙ্ক | `DATA UPDATE TIME` |
| পুরনো পাঞ্চ টানা | `DATA QUERY ATTLOG StartTime=YYYY-MM-DD 00:00:00\tEndTime=YYYY-MM-DD 23:59:59` |
| সংযোগ পরীক্ষা | `CHECK` |
| ডিভাইস থেকে মুখ মোছা (পুরনো ফার্মওয়্যার) | `DELETE USER PIN=<device_employee_code>` |
| ডিভাইস থেকে কর্মী মোছা (Push 3.x) | `DATA DELETE user Pin=<device_employee_code>` |
| কর্মী পাঠানো (Push 3.x) | `DATA UPDATE user …` (পুরনো ফার্মওয়্যারে `DATA UPDATE USERINFO …`) |
| কর্মীকে Time Rule [1] দেওয়া (Push 3.x, প্রতিটি পাঠানোর সাথে) | `DATA UPDATE userauthorize Pin=<কোড>\tAuthorizeTimezoneId=1\tAuthorizeDoorId=1` |
| মেশিনের User ও মুখের তালিকা আনা | `DATA QUERY tablename=user …`, `DATA QUERY tablename=biodata …` |

পাঁচ মিনিটে উত্তর না এলে কমান্ডটা আবার পাঠানো হয়; স্ক্রিনের Command History-তে `pending / sent / done / failed` দেখা যায়।

### Rebuild (পাঞ্চ থেকে দিন আবার তৈরি)

`POST /api/hrms/attendance/punches/rebuild` — `{date_from, date_to, device_id?}`

⚠️ ডিভাইসে কিছু পাঠানো হয় না; হাতে থাকা পাঞ্চ থেকেই ওই তারিখগুলোর দিনের সারি নতুন করে লেখা হয়। ম্যাপিং দেরিতে হলে, সপ্তাহখানেক অফলাইনের পরে, বা নিয়ম বদলালে এটাই ফেরার পথ। অচেনা কোড বাদ যায় (ম্যাপ করলে নিজেই তৈরি হয়)।

---

## ৭. ডিভাইস ছাড়া পরীক্ষা

```bash
# ১. হ্যান্ডশেক
curl "http://127.0.0.1:8000/api/iclock/cdata?SN=<serial>&options=all&pushver=2.4.1"

# ২. দুইটা পাঞ্চ (ট্যাব দিয়ে আলাদা করা)
printf '1001\t2026-11-19 09:10:00\t0\t15\r\n1001\t2026-11-19 20:40:00\t1\t15\r\n' \
  | curl -X POST --data-binary @- \
    "http://127.0.0.1:8000/api/iclock/cdata?SN=<serial>&table=ATTLOG&Stamp=1"
```

তারপর `hrm_attendance_punches` ও `hrm_attendance_entries` দেখুন — in/out, `attendance_source='biometric'`, `approval_status='pending'`।

একই পাঞ্চ আবার পাঠালে নতুন সারি হবে না; আগের দিনের পাঞ্চ পরে এলে in/out নিজেই ঠিক হয়ে যাবে।

---

## ৮. ইনস্টলেশনের দিনের চেকলিস্ট

বিস্তারিত ছাপার চেকলিস্ট: **`face-attendance-install-checklist.md`**। সংক্ষেপে:

1. **পাবলিক ঠিকানা পৌঁছায় কি না** — ল্যাপটপ থেকে (অফিসের নেট দিয়ে):

   ```bash
   curl -i "https://<client-domain>/api/iclock/ping?SN=TEST-123"
   ```

   - `HTTP/1.1 403` + `UNREGISTERED` → **ঠিক আছে**: সার্ভার পর্যন্ত পৌঁছাচ্ছে, শুধু serial নিবন্ধিত নয়।
   - `404` → রুট ক্যাশ পুরনো: সার্ভারে `php artisan route:clear` চালান।
   - `timeout` / TLS error → DNS, ফায়ারওয়াল বা সার্টিফিকেট ঠিক করুন — ডিভাইসও এখানেই আটকাবে।

2. **HTTPS সার্টিফিকেট বৈধ** — বেশিরভাগ ফার্মওয়্যার self-signed সার্টিফিকেট নেয় না।
3. **সার্ভারের সময়** — `Asia/Dhaka`; ডিভাইসের ঘড়ি এর সাথেই মেলানো হবে।
4. **Serial নম্বর** (Menu → About) — Devices স্ক্রিনে নিবন্ধন করুন।
5. **প্রথম যোগাযোগ** — Last Contact সময় দেখা উচিত (RequestDelay ~১০ সেকেন্ড)।
6. **একটা পাঞ্চ দিয়ে পরীক্ষা** — Devices → Punches-এ রেকর্ড, হাজিরা খাতা (Attendance Register)-এ দিনের সারি।
7. **কর্মচারী ম্যাপিং** — Unmatched শূন্য হওয়া উচিত।

---

## ৯. অনুমতি (কে ডিভাইস সামলাতে পারবে)

হাজিরা ও ডিভাইসের রুটগুলো এখন permission map-এ বসানো এবং locked গ্রুপে আছে; তবে **enforcement সুইচ ডিফল্টে বন্ধ** — সার্ভারের `.env`-এ চালু করতে হয়:

```bash
ROUTE_PERMISSIONS_ENFORCE=true
php artisan config:cache
```

| কাজ | যে permission লাগে |
|---|---|
| ডিভাইস তালিকা, পাঞ্চ/কমান্ড দেখা, নিবন্ধন/এডিট/স্টেটাস, ম্যাপিং, কমান্ড পাঠানো, Unmatched ম্যাপ করা, দিন rebuild | `hrm.attendance.device.manage` |
| Unmatched তালিকা দেখা | `hrm.attendance.view` |
| Audit history | `hrm.attendance.audit.view` |
| Monthly summary | `hrm.attendance.monthly.view` |
| Attendance report | `hrm.attendance.report.view` |

⚠️ **চালু করার আগে অডিট লগ পড়ুন:** `storage/logs/permission-audit-*.log`-এ দেখা যায় কোন রুটে কোন রোলে "would-block" হচ্ছিল। ভুল ম্যাপিং কেবল কাস্টমারের কেরানির কাছেই ধরা পড়ে, তাই এক গ্রুপ চালু করে কিছুদিন দেখে পরেরটা — এই নিয়মই রাখা হয়েছে। কোম্পানি ১ ও অ্যাডমিন রোল blanket-এ সব পার হয়, তাই তাদের দিয়ে পরীক্ষা করে কিছু বোঝা যায় না।

---

## ১০. ডিভাইসের স্বাস্থ্য (স্বয়ংক্রিয়)

প্রতি ১৫ মিনিটে চলা কমান্ড:

```bash
php artisan attendance:device-health          # শুধু রিপোর্ট
php artisan attendance:device-health --fix    # ঘড়ি সরে যাওয়া ডিভাইসের জন্য Sync Clock জমা করে
```

- ১৫ মিনিটের বেশি যোগাযোগ নেই → **QUIET**
- ৫ মিনিটের বেশি ঘড়ির ব্যবধান → **DRIFT** (সাথে `1h 46m behind` ইত্যাদি)
- আউটপুট যায় `storage/logs/attendance-device-health.log`-এ

⚠️ **cron ছাড়া কিছু চলে না** — সার্ভারে এক লাইন লাগে:

```
* * * * * cd /path/to/cashbook_api && php artisan schedule:run >> /dev/null 2>&1
```

`--fix` ডিফল্টে বন্ধ, কারণ শিফট চলার মাঝে ঘড়ি বদলালে পাঞ্চের সময় এলোমেলো হতে পারে। তাই নির্ধারিত রানে ঘড়ি নিজে থেকে মেলে না — DRIFT দেখলে ডিভাইস স্ক্রিন থেকে হাতে **Sync Clock** দিন, অথবা সুবিধামতো সময়ে `--fix` চালান।

---

## ১১. ইচ্ছাকৃতভাবে যা নেই

বাকি কাজের তালিকা এক জায়গায়: **§১৪**। এখানে শুধু নীতিগত সিদ্ধান্ত।

- **সার্ভার থেকে মুখ নেওয়া (enrollment)**: মুখ সবসময় মেশিনেই নেওয়া হয় — মালিকের সিদ্ধান্ত। সফটওয়্যার শুধু ID, নাম, কার্ড পাঠায় (§১২)।
- **পাঞ্চ সংরক্ষণের মেয়াদ**: সেটিং আছে (উপরের ট্যাব), কিন্তু কোনো ব্রাঞ্চ সংখ্যা না দিলে ডিফল্টে সব পাঞ্চ চিরকাল থাকে।
- **এক মেশিনের মুখ অন্য মেশিনে কপি**: পরিকল্পনা তৈরি, কিন্তু **পরবর্তীর জন্য রাখা** (§১৪)। এখন উপায়: প্রতিটা মেশিনে আলাদা মুখ নেওয়া, অথবা মেশিনের USB Manager দিয়ে পেনড্রাইভে কপি (পেনড্রাইভ FAT32, ৩২ GB বা ছোট)।

---

## ১২. ২০২৬-১১-২৮ ও ২৯: কর্মচারী সিঙ্ক, Analytics, সতর্কবার্তা

### যা করা হলো

**কর্মচারী মেশিনে পাঠানো ও আনা**
- **Send to Device / Send Missing** — কর্মচারীর ID (Device Code), নাম ও কার্ড মেশিনে যায়; মুখ মেশিনেই নিতে হয়। Push 3.x-এ `DATA UPDATE user …`, পুরনো ফার্মওয়্যারে `DATA UPDATE USERINFO …`।
- **Fetch Users** — মেশিনের User তালিকা (কোড, নাম, কার্ড) আনে, টেবিল `hrm_attendance_device_users`; প্রতিবার আগের তালিকা সরিয়ে নতুন বসায়। মেশিনে নতুন User যোগ হলেও নিজে থেকে আসে।
- **Delete on Device** — Push 3.x-এ `DATA DELETE user Pin=…` (পুরনো `DELETE USER` SenseFace মানে না)। হাজিরা ও ম্যাপিং থেকে যায়।
- **Auto Code** — কোডহীনদের কোড: কর্মচারীর নিজের Device Code থাকলে সেটা, না থাকলে পরের খালি নম্বর। **নতুন নম্বর পুরো কোম্পানিতে আলাদা**, তাই একজনের কোড সব মেশিনে একই।
- **সব মেশিনে পাঠান** — তালিকার পাতায়: ১) সব মেশিনের তালিকা আনুন, ২) কোড দিয়ে পাঠান (চলে যাওয়াদের মুছেও দেয়)।
- **কর্মচারী সেভ হলেই** — নতুন Active কর্মচারী শাখার সব মেশিনে কোড পেয়ে চলে যান; নাম/কার্ড/শাখা বদলালে হালনাগাদ যায়; Inactive করলে সব মেশিন থেকে মুছে যান। মেশিনের সমস্যায় কর্মচারী সেভ কখনো আটকায় না।
- **চলে যাওয়া কর্মচারী** — মেশিনে থাকলে লাল সতর্কবার্তা ও "মেশিন থেকে মুছুন"; মোছার নির্দেশ জমা হলে "মোছা হচ্ছে…", একই নির্দেশ দুবার জমা হয় না; Send Missing কখনো তাঁদের ফেরত পাঠায় না।
- **মুখ নেওয়া হয়েছে কি না** — Fetch Users মুখের তালিকাও চায় (`DATA QUERY tablename=biodata`); শুধু "এই কোডের মুখ আছে কি না" রাখা হয় (`has_face`), **মুখের ডাটা কখনো রাখা বা log করা হয় না**। Type 2/9 = মুখ, আঙুলের ছাপ বাদ।

**স্ক্রিন (Attendance Devices)**
- ট্যাবের ক্রম: **Devices → Analytics → Device Settings**।
- মেশিনে চাপলে আলাদা পাতা (← সব মেশিন), ভেতরে **কর্মচারী / হাজিরা** ট্যাব।
- কর্মচারী ট্যাবে **তিন ধাপ** (তালিকা আনুন → কোড দিন → পাঠান), একটা তালিকা, রঙিন Status ট্যাব (No code, Not on device, On both, Not mapped, চলে গেছেন, মোছা হচ্ছে, মুখ নেওয়া বাকি), Search, প্রতি সারিতে একটা প্রধান বোতাম + ⋯, "মুখ" কলাম। হাতে ম্যাপ লুকানো, "+ একজনকে হাতে ম্যাপ করুন"।
- **Analytics** — ৯টা কার্ড (অনলাইন, সক্রিয়, আজ পাঞ্চ দিয়েছেন, পাঠানো বাকি, কোড নেই, চলে গেছেন, মুখ বাকি, মালিকহীন পাঞ্চ, ব্যর্থ নির্দেশ), "যা করতে হবে" তালিকা, মেশিন অনুযায়ী টেবিল (ঘড়ি কত মিনিট আগে/পিছে সহ), ১৪ দিনের পাঞ্চ (মসৃণ এরিয়া চার্ট), ৭ দিনের নির্দেশ, আজকের ঘণ্টা অনুযায়ী পাঞ্চ, "এখনো পাঞ্চ দেননি" তালিকা।
- **ঘণ্টার আইকন (Notification Center)** — "Attendance Device Offline" (১৫ মিনিট যোগাযোগ নেই) আর "Left, Still on Device"; চাপলে Analytics খোলে; দেখেন শুধু `hrm.attendance.device.manage` যাঁদের আছে।
- **Device Settings → প্রতিবার কতটি নির্দেশ** — মেশিন প্রতি যোগাযোগে কতগুলো নির্দেশ নেবে (১০ ডিফল্ট, ১–১০০)।
- Attendance Setup-এর বাম মেনু: গোল কোণা বাদ, খোলা ট্যাব নীল + ডান পাশে দাগ।

**API / ডাটাবেইজ**
- নতুন route: `devices/{id}/users`, `devices/{id}/unmapped`, `devices/{id}/auto-map`, `devices/bulk-sync`, `devices/analytics` — ডিপ্লয়ের পর `route:clear`।
- নতুন টেবিল/কলাম: `hrm_attendance_device_users` (`2026_11_28_attendance_device_users.sql`), `has_face` (`2026_11_29_device_users_has_face.sql`) — দুটোই `patch:add-unit-type` নিজেই করে।
- `patch:add-unit-type` একবারের ধাপ: **যে রোলের হাতে অন্তত একটা `hrm.*` আছে, সে সব `hrm.*` পায়** (Accountant-ও; প্রতিটা DB-তে একবারই, `permission_grant_marks`)।
- `nibirnirmandb`-তে (লোকাল) দুটো টেবিল/কলাম বসানো আছে।

**লাইভে যা যাচাই হয়েছে (nibirnirman, SenseFace 7B, Push 3.1.2)**
- Fetch Users, Send to Device, মুখ নিয়ে পাঞ্চ নামসহ আসা, Delete on Device ও আবার যোগ, নতুন তালিকা ও Auto Code — সব ঠিক।

### কোড কোথায় (২০২৬-১১-২৯ শেষে)
- **API:** `e76b8de2` (সেভ হলেই মেশিনে, চলে যাওয়া), `74b47545` (Analytics), `485cbe49` (মুখ আছে কি না), `583aa858` (ঘণ্টার সতর্কবার্তা, প্রতিবার কতটি নির্দেশ, HRM পারমিশন)।
- **UI:** শেষ commit `8e3094da`।

### আগামীতে করতে হবে

তালিকাটা এখন **§১৪**-এ (২০২৬-১২-০১-এর কোড যাচাইসহ)।

- `hrm_employees.card_no` বেতন শিটের কার্ড নম্বর হিসেবেও মেশিনের Card ঘরে যায় — মালিকের সিদ্ধান্ত: পাঠানো চলবে, এখন থেকে কার্ড নম্বর দেওয়া হবে না।

## ১৩. ২০২৬-১১-৩০: Time Rule, দুবার মুখ, নতুন নাম

### "Invalid time period" — সফটওয়্যার থেকে পাঠানো কর্মীর
- **কারণ:** SenseFace 7B-এর মতো দরজার মেশিনে প্রত্যেক কর্মীর দুটো জিনিস লাগে — তার তথ্য (`user`) আর কখন ঢুকতে পারবে (`userauthorize`)। মেশিনে সরাসরি যোগ করলে মেশিন নিজেই Time Rule [1] বসায়; সফটওয়্যার শুধু তথ্য পাঠাত, তাই মেশিন বলত "Invalid time period"। মেশিনে Labiba-র Time Rule [1]-এ টিক দিতেই "Thank you" এসেছে।
- **সমাধান:** Push 3 মেশিনে প্রতিটি Send-এর সাথে আরেকটি নির্দেশ যায় — `DATA UPDATE userauthorize Pin=<কোড>	AuthorizeTimezoneId=1	AuthorizeDoorId=1` (Time Rule [1] = মেশিনের ২৪ ঘণ্টার নিয়ম, দরজা ১)। পুরোনো ফার্মওয়্যারে আগের মতোই।
- **আগে পাঠানো কর্মীদের জন্য:** একবার **সব মেশিনে পাঠান**।
- **মেশিনে হাতে:** User Mgt → কর্মী → Edit → Access Settings → Time Period → **Time Rule [1]**-এ টিক। তালিকায় ৫০টা নিয়ম থাকে — ওগুলো মেশিনের সব নিয়ম, কর্মীর জন্য একটি বেছে নিতে হয়।
- কোড: `AttendanceDeviceController::authorizeCommand()` (API `c7e11ac9`)।

### Time Rule [1], [2] … — এগুলো কী

Time Rule = মেশিনের **দরজা খোলার সময়সূচি**: সপ্তাহের কোন দিনে কোন সময়ের মধ্যে মুখ দিলে মেশিন নেবে। সময়ের বাইরে → "Invalid time period"।

- মেশিনে সাধারণত ৫০টা নিয়মের ঘর থাকে — আলাদা দলের জন্য আলাদা সময় বাঁধতে। প্রতিটা নিয়মে প্রতিদিনের জন্য সাধারণত তিনটা পর্যন্ত সময়-খণ্ড (যেমন ৮–১২টা, ২–৬টা)।
- ডিফল্টে শুধু **[1]** সব দিন ২৪ ঘণ্টা খোলা; বাকিগুলো ফাঁকা (০০:০০–০০:০০) = কখনোই খোলা নয়, যতক্ষণ না কেউ সাজায়।
- উদাহরণ: [2] শনি–বৃহস্পতি ৮টা–৮টা (অফিস), [3] রাত ৮টা–সকাল ৮টা (নাইট গার্ড), [4] শুধু শুক্রবার।
- কর্মীর পাতায় এক বা একাধিক নিয়মে টিক দেওয়া যায়; যেকোনো একটার সময়ে মুখ দিলেই নেয়। **কোনোটাতে টিক না থাকলে কখনোই নেয় না** — Labiba-র ক্ষেত্রে এটাই হয়েছিল।

**আমাদের নিয়ম: সবার জন্য Time Rule [1]।** মেশিন শুধু হাজিরার জন্য, দরজা আটকানোর কাজ নেই। দেরি, আগে বের হওয়া, শিফট — সব হিসাব সফটওয়্যারে। মেশিনে সময় বাঁধলে কেউ শিফটের একটু আগে-পরে এলে মুখই নেবে না, হাজিরাই রেকর্ড হবে না। অন্য নিয়মগুলো কাজে লাগে শুধু মেশিন দিয়ে দরজার লক নিয়ন্ত্রণ করলে।

### একই আগমনে দুবার মুখ
- প্রথম মুখের **৩০ মিনিটের মধ্যে** আবার মুখ দিলে সেটা একই আগমন — **Out নয়**। আগে ০৭:৫১ আর ০৮:১০-এর দুটো মুখ Out ধরে দিনটা **Half Day** হতো।
- ৩০ মিনিটের পরের শেষ মুখই Out।
- কোড: `AttendancePunchProcessor::SAME_ARRIVAL_MINUTES = 30` (API `532300f9`)। ৩০ মিনিট কোডে বাঁধা — কোনো শাখায় অন্য সময় লাগলে সেটিং বানাতে হবে।
- লোকালে যাচাই (rollback): ০৭:৫১ + ০৮:১০ → Out ফাঁকা, Present; + ১৭:০৫ → Out ১৭:০৫।
- আগে থেকে Half Day হয়ে থাকা সারি নিজে থেকে বদলায় না; সেদিনের পরের মুখে বা **Rebuild Days**-এ ঠিক হয়।

### Manual Attendance → হাজিরা খাতা
- স্ক্রিনে এখন মেশিন আর হাতের দুই হাজিরাই, তাই নাম **Attendance Register / হাজিরা খাতা** (UI `4a1bb306`)। কর্মী ফর্মের চেকবক্স: "হাজিরা খাতায় দেখান"। খোঁজে "manual attendance" লিখলেও পাওয়া যায়।

## ১৪. বাকি কাজ (২০২৬-১২-০১, কোড যাচাই করে)

### যা যাচাই করে ঠিক পাওয়া গেছে
- API-র টেস্ট: `AdmsAttendanceTest` ৩৭/৩৭, `AttendancePermissionTest` ৪/৪ পাস।
- সময়সূচি বসানো আছে (`routes/console.php`): `attendance:device-health` প্রতি ১৫ মিনিটে, `attendance:prune-punches` রাত ০২:৩০-এ। সার্ভারে cron লাগবেই (§১০)।
- UI: `npm run help:check` আর `npm run i18n:check` দুটোই ঠিক (বাংলা ১০০%)।
- attendance কোডে কোনো TODO / FIXME নেই।

### এখনই করা যায়
- **মোবাইলে "Send Missing (10)" বোতাম দুই লাইনে ভাঙে** — ব্রাউজারে মোবাইল মাপে দেখে ঠিক করতে হবে।
- **লোকাল `nibirnirmandb` পরিষ্কার** — নকল মেশিন id 999-এর দুটো সারি; "Test Name" (10024)-এর একই মোছার নির্দেশ কয়েকবার pending।
- **টেস্ট চালানোর মেমরি** — `php artisan test` ১২৮ MB-তে route লোড করতে গিয়ে থেমে যায়। এখনকার উপায়: `php -d memory_limit=1G vendor/bin/phpunit -d memory_limit=1G <ফাইল>`। স্থায়ী সমাধান: `phpunit.xml`-এ `<ini name="memory_limit" value="1G"/>`।

### লাইভে একবার
- আগে পাঠানো কর্মীদের Time Rule [1] দিতে প্রতিটি শাখায় একবার **সব মেশিনে পাঠান** (§১৩)।

### সিদ্ধান্ত বা পরীক্ষা লাগবে
- **৩০ মিনিটের "একই আগমন"** কোডে বাঁধা (`AttendancePunchProcessor::SAME_ARRIVAL_MINUTES`)। কোনো শাখায় অন্য সময় লাগলে শাখার সেটিং বানাতে হবে।
- **এক মেশিনের মুখ অন্য মেশিনে কপি (সার্ভার দিয়ে)** — দূরের দুই ফ্যাক্টরির জন্য। পরিকল্পনা: মুখের ডাটা থাকবে শুধু অপেক্ষমাণ নির্দেশে, মেশিন নিলে বা ১ দিন পর মুছে যাবে; নতুন অনুমতি `hrm.attendance.face.copy`; কে কখন কপি করলেন লেখা থাকবে; শুধু একই মডেল; প্রথমে একজন করে। **শুরুর আগে মালিকের সম্মতি লাগবে যে মুখের ডাটা সাময়িকভাবে সার্ভার দিয়ে যাবে।**
- **মেশিন কত সময় অনলাইন ছিল (৭ দিনে %)** — নতুন ছোট টেবিল লাগবে; আপাতত দরকার নেই।
