# ধাপ ৪ — সার্ভারে নতুন ব্যবস্থা পরীক্ষা (staging + krishibitan)

তারিখ: ২০২৬-১২-১০ · কোড: `centralize-tenants-api` / `centralize-tenants-ui` branch

**মূল নীতি:** এখনকার কোনো সাইটের ফোল্ডার, `.env`, ডাটাবেস বা nginx config-এ হাত দেওয়া হবে না।
নতুন ব্যবস্থা পাশে আলাদা ফোল্ডারে বসবে, দুটো **নতুন পরীক্ষার সাবডোমেইন** দিয়ে খোলা হবে।
কিছু ভুল হলে নতুন ফোল্ডার আর DNS রেকর্ড মুছে দিলেই আগের অবস্থা — লাইভে কোনো প্রভাব নেই।

পরীক্ষার ঠিকানা (উদাহরণ — নাম আপনার পছন্দমতো):

| পরীক্ষার ঠিকানা | ডাটাবেস |
|---|---|
| `c-staging.cashbookbd.com` | staging-এর ডাটাবেস |
| `c-krishibitan.cashbookbd.com` | `krishibitandatabase` |

> দুটো সাইট একই ডাটাবেস দুই দিক থেকে খুললে দুই জায়গা থেকে লেখা হবে। staging আর krishibitan দুটোই
> ডেমো, তাই চলে। আসল ক্লায়েন্টের সাথে এটা করা যাবে না — তাদের বেলায় ধাপ ৫-এ DNS বদলে একবারে সরানো।

---

## ১. আগে ব্যাকআপ

দুই ডাটাবেসের সকালের ব্যাকআপ আছে কিনা মিলিয়ে নিন। ধাপ ৪-এ patch চলবে (কলাম যোগ/নাম বদল) — ব্যাকআপ ছাড়া শুরু নয়।

## ২. ডাটাবেস ইউজার

সব ক্লায়েন্টের জন্য একটা অ্যাপ ইউজার — শুধু নিজেদের DB-তে অধিকার, `DROP` নয়:

```sql
CREATE USER 'cashbook_app'@'localhost' IDENTIFIED BY '<নতুন শক্ত পাসওয়ার্ড>';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE, LOCK TABLES, CREATE TEMPORARY TABLES
  ON `cashbook_central`.* TO 'cashbook_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE, LOCK TABLES, CREATE TEMPORARY TABLES
  ON `krishibitandatabase`.* TO 'cashbook_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE, LOCK TABLES, CREATE TEMPORARY TABLES
  ON `<staging DB>`.* TO 'cashbook_app'@'localhost';
```

patch চালানোর জন্য আলাদা ইউজার (`ALTER`, `CREATE`, `INDEX`, `TRIGGER`, `REFERENCES` সহ) — অথবা patch আপনার
admin/root ইউজারে চালান।

⚠️ **পুরনো ক্লায়েন্ট-ইউজারগুলো (`krishibitanuser` ইত্যাদি) মুছবেন না, তাদের অধিকারও কমাবেন না।**
ট্রিগারগুলো তাদের নামে (definer) তৈরি, আর ট্রিগার চলে **definer-এর অধিকারে** — যে ইউজার ভাউচার সেভ করছে
তার নয়। লোকাল মহড়ায় (২০২৬-১২-১০) দুটোই দেখা গেছে:
- definer ইউজার নেই → `1446 The user specified as a definer does not exist`
- definer আছে কিন্তু ঐ DB-তে অধিকার নেই (যেমন DB অন্য নামে কপি) → `1142 TRIGGER command denied`

দুই ক্ষেত্রেই সেই ক্লায়েন্টের **কোনো ভাউচার সেভ হবে না।** তাই ডাটাবেসের নাম বদলালে বা কপি করলে ঐ definer-কে
নতুন DB-তে অধিকার দিতে হবে।

**স্থায়ী সমাধান — এক definer:** একটা আলাদা ইউজারের নামে সব ট্রিগার নতুন করে বানানো যায়, তাহলে পুরনো ক্লায়েন্ট-ইউজারের ওপর আর নির্ভর থাকে না:

```sql
CREATE USER 'cashbook_definer'@'localhost' IDENTIFIED BY '<শক্ত পাসওয়ার্ড>' ACCOUNT LOCK;
GRANT SELECT, INSERT, UPDATE, DELETE, TRIGGER ON `<প্রতিটা ক্লায়েন্ট DB>`.* TO 'cashbook_definer'@'localhost';
```

`.env`-এ `TRIGGER_DEFINER=cashbook_definer@localhost`, তারপর `php artisan config:cache` আর (root/admin ইউজারে) `php artisan tenants:run patch:add-unit-type --all`। patch-এর শেষ ধাপ প্রতিটা DB-র ট্রিগার এই ইউজারের নামে নতুন করে বানায়; বানাতে না পারলে আগেরটা ফেরত রাখে। `TRIGGER_DEFINER` ফাঁকা থাকলে কিছুই বদলায় না।

## ৩. central ডাটাবেস

repo-র `database/sql/2026_12_10_cashbook_central.sql` একবার চালান (admin ইউজারে), তারপর:

```sql
INSERT INTO cashbook_central.tenants (domain, db_name, note, created_at) VALUES
  ('c-staging.cashbookbd.com',    '<staging DB>',          'step 4 test', NOW()),
  ('c-krishibitan.cashbookbd.com','krishibitandatabase',   'step 4 test', NOW());
```

`domain` ছোট হাতের অক্ষরে, `https://` বা `/` ছাড়া।

## ৪. API কোড (নতুন ফোল্ডারে)

```bash
cd /home/<user>
git clone -b centralize-tenants-api https://github.com/lutforurc/cashbook_api.git central-api
cd central-api
composer install --no-dev --optimize-autoloader
cp /path/to/staging-api/.env .env      # শুরু হিসেবে staging-এর .env
```

`.env`-এ বদল:

```
APP_URL=https://c-staging.cashbookbd.com
DB_USERNAME=cashbook_app
DB_PASSWORD=<২-এর পাসওয়ার্ড>
DB_DATABASE=no_tenant_selected        # ইচ্ছা করে অস্তিত্বহীন: middleware বাদ পড়লে ভুল DB নয়, error
TENANCY_ENABLED=true
CENTRAL_DB_DATABASE=cashbook_central
```

তারপর:

```bash
mkdir -p public/tenants storage/app/tenants
chmod -R 775 storage bootstrap/cache public/tenants
php artisan config:cache && php artisan route:cache
php artisan tenants:run "about --only=environment" --all     # দুটোই "succeeded" দেখাবে
```

## ৫. schema patch

```bash
php artisan tenants:run patch:add-unit-type --all
```

(patch ইউজারের .env দিয়ে চালাতে চাইলে `DB_USERNAME/DB_PASSWORD` সাময়িক বদলে চালিয়ে আবার ফেরত দিয়ে
`config:cache`।) শেষে "2 succeeded, 0 failed" দেখতে হবে; কোনো warning থাকলে আমাকে পাঠান।

## ৬. আপলোড করা ফাইল কপি

পুরনো সাইটের আপলোড ফোল্ডার নতুন জায়গায় **কপি** (সরানো নয় — পুরনো সাইট চলতে থাকবে):

```bash
OLD=/path/to/krishibitan-api; NEW=/home/<user>/central-api; DB=krishibitandatabase
mkdir -p $NEW/public/tenants/$DB $NEW/storage/app/tenants/$DB
for d in images company_image emp_image user_profile project_voucher sale_document site_media uploads in_app_messages assets; do
  [ -d $OLD/public/$d ] && rsync -a $OLD/public/$d $NEW/public/tenants/$DB/
done
[ -d $OLD/storage/app/public ]            && rsync -a $OLD/storage/app/public/            $NEW/storage/app/tenants/$DB/public/
[ -d $OLD/storage/app/private/documents ] && rsync -a $OLD/storage/app/private/documents/ $NEW/storage/app/tenants/$DB/documents/
```

staging-এর জন্য `OLD` আর `DB` বদলে আবার।
`public/assets` ফোল্ডারও কপি করবেন (`assets` লুপে যোগ করে) — ট্যুরিজমের (visa / visitor) আপলোড সেখানে থাকে। কোডের কিছু ফাইলও সাথে আসবে, তাতে ক্ষতি নেই।

## ৭. ফ্রন্টএন্ড build

সার্ভারে build চলে না (মেমরি কম) — লোকালে:

```powershell
cd F:\All_Database\cashbookbd_react; git switch centralize-tenants-ui; $env:VITE_API_URL=''; npm run build
```

তৈরি `dist/` ফোল্ডার সার্ভারে `/home/<user>/central-react/dist`-এ আপলোড।
`VITE_API_URL` ফাঁকা — ফ্রন্টএন্ড যে ঠিকানায় খোলা, সেটারই `/api` ডাকবে।

## ৮. DNS আর SSL

- Cloudflare-এ দুটো A রেকর্ড: `c-staging`, `c-krishibitan` → সার্ভারের IP।
- ধাপ ৪-এ wildcard সার্টিফিকেট লাগবে না — এই দুই নামের সাধারণ Let's Encrypt সার্টিফিকেট
  (CloudPanel-এ সাইট যোগ করলে নিজেই দেয়, অথবা `certbot --nginx -d c-staging.cashbookbd.com -d c-krishibitan.cashbookbd.com`)।
- wildcard (`*.cashbookbd.com`, DNS challenge) লাগবে ধাপ ৫-এ।

## ৯. nginx

নমুনায় দুটো অংশ: `accounts-<client>` (React + `/api`) আর `<client>` (পুরোটা Laravel — Blade পাতা, `/api`, হাজিরার মেশিন, পরে ওয়েবসাইট)। দুই ঠিকানারই `tenants`-এ লাইন লাগে, একই `db_name`।

`docs/tanents/nginx-wildcard.conf` নমুনা থেকে, কিন্তু `server_name`-এ **শুধু দুই পরীক্ষার নাম**
(wildcard নয় — এখনই `*.cashbookbd.com` দিলে, যেসব সাবডোমেইনের নিজের config নেই সেগুলো এখানে এসে পড়বে):

```
server_name c-staging.cashbookbd.com c-krishibitan.cashbookbd.com;
root /home/<user>/central-api/public;        # API
...  location / { root /home/<user>/central-react/dist; ... }
fastcgi_pass <এই সার্ভারের php-fpm socket>;
```

⚠️ `location ^~ /tenants/ { return 404; }` লাইনটা বাদ দেবেন না — না থাকলে এক ক্লায়েন্ট ঠিকানা লিখে
আরেকজনের ফাইল খুলতে পারবে।

```bash
nginx -t && systemctl reload nginx
```

## ১০. PHP-FPM

এক pool সব ক্লায়েন্টের হবে, তাই একজনের ভারী রিপোর্ট সব worker আটকাতে না পারে:

```
pm.max_children = <মেমরি অনুযায়ী, ৪ GB-এ ~১০–১৫>
request_terminate_timeout = 120s
```

ধাপ ৪-এ দুটো ডেমো সাইট — এখনকার pool-ই চলবে; ধাপ ৫-এর আগে ঠিক করবেন।

## ১১. পরীক্ষা (দুই ঠিকানাতেই)

1. লগইন পাতা খোলে; ব্রাউজারের Network-এ API ডাক যায় একই ঠিকানার `/api/...`-তে।
2. লগইন করে কোম্পানির নাম আর শেষ কয়েকটা ভাউচার — পুরনো সাইটের সাথে মিলে।
3. দুই ট্যাবে দুই সাইট একসাথে খুলে, একটায় এন্ট্রি — অন্যটায় দেখা যায় না।
4. লোগো, কর্মচারীর ছবি, ভাউচারের ছবি দেখা যায়; নতুন ছবি আপলোড হয়ে
   `public/tenants/<DB>/...`-তে যায়।
5. একটার token (লগইন) দিয়ে অন্য ঠিকানায় — ঢোকা যায় না।
6. `https://c-staging.cashbookbd.com/tenants/krishibitandatabase/...` → 404।
7. `cashbook_central.tenants`-এ নেই এমন নাম (DNS যোগ করে) → 404।
8. একটা রিপোর্ট প্রিন্ট আর একটা ভাউচার সেভ (ট্রিগার চলছে কিনা)।
9. `storage/logs/laravel.log`-এ লাইনে `"tenant":"<DB>"` আছে।

## লোকাল মহড়ার ফল (২০২৬-১২-১০)

`krishibitandatabase` আর `aftradingdb`-এর কপি (`rh_krishibitan`, `rh_aftrading`) দিয়ে এই runbook-এর
২–১১ লোকালে চালানো হয়েছে; API চলেছে `cashbook_app` ইউজারে আর `DB_DATABASE=no_tenant_selected` দিয়ে।

| পরীক্ষা | ফল |
|---|---|
| central DB + ২ tenant | ঠিক |
| `tenants:run patch:add-unit-type --all` | ২ সফল, ০ ব্যর্থ, কোনো error নেই; দুই DB-র কলাম পুরো এক |
| ফ্রন্টএন্ড build (`VITE_API_URL` ছাড়া) | ঠিক; JS-এ কোনো API ঠিকানা বসে নেই |
| লগইন পাতা, API একই ঠিকানায় | ঠিক |
| দুই ক্লায়েন্ট নিজের ব্রাঞ্চ দেখে | ঠিক (Krishibitan / AF TRADING) |
| এক ঠিকানার token অন্য ঠিকানায় | 401 — ঢোকা যায় না |
| আপলোড ফাইল নিজের ফোল্ডার থেকে | ঠিক |
| `/tenants/...` সরাসরি | 404 |
| অজানা ঠিকানা | 404 — আগে 500 হচ্ছিল (404 পাতা ভুল DB খুলতে যাচ্ছিল), ঠিক করা হয়েছে |
| ট্রিগার (`cashbook_app` দিয়ে সেভ) | definer-এর অধিকার থাকলে ঠিক — ওপরের ২ নম্বর অংশের সতর্কতা দেখুন |
| লগে ক্লায়েন্টের নাম | ঠিক (`{"tenant":"rh_aftrading"}`) |

লোকালে যা পরীক্ষা করা যায়নি: আসল nginx আর SSL, পাসওয়ার্ড দিয়ে লগইন (token দিয়ে পরীক্ষা), ব্রাউজার থেকে নতুন ছবি আপলোড।

**`/assets/` — সংঘাত নেই (যাচাই ২০২৬-১২-১০):** ট্যুরিজমের ফাইল কখনো `/assets/...` ঠিকানা থেকে দেখানো হয় না;
ডাউনলোড হয় `/tourism/download/{file}` দিয়ে, যা ক্লায়েন্টের নিজের ফোল্ডার (`public/tenants/<DB>/assets/`) থেকে পড়ে —
লোকালে পরীক্ষিত। তাই কোড বদল লাগেনি; শুধু ফাইল কপিতে `assets` ফোল্ডার যোগ (৬ নম্বর অংশ)।

**পুরনো Blade পাতা:** পুরনো ব্যবহারকারীরা `<client>.cashbookbd.com`-এ Blade পাতা (`/login`, `/accounts/...`) ব্যবহার করেন।
তাই ঐ ঠিকানা পুরোটা Laravel-এ যায় (nginx নমুনার দ্বিতীয় অংশ) — আজ যেমন। লোকালে Blade লগইন পাতা নতুন ব্যবস্থায় খোলে
(অজানা ঠিকানায় 404)।

## ফিরে যাওয়া

nginx-এ নতুন server block মুছে `reload`, Cloudflare-এ দুই A রেকর্ড মুছুন।
পুরনো সাইটগুলো এর মধ্যে কখনো বদলায়নি। শুধু ওপরের ৫ নম্বর অংশের patch-এ যোগ হওয়া কলামগুলো DB-তে থাকবে —
সেগুলো সব সাইটের কোডের সাথেই মেলে, ক্ষতি নেই।
