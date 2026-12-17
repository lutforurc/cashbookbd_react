# Live Central — পূর্ণ হাতবই (২০২৬-১২-১৭ পর্যন্ত)

**Claude-কে এই ফাইল দিলে:** আগে "নিয়ম" অংশ পড়বে, তারপর server-এর অবস্থা **যাচাই** করবে (এখানে লেখা অবস্থা পুরনো হতে পারে)। server-এর command user নিজে চালায় — একবারে একটি করে, বাংলায়, paste করার মতো।

আগের নথি: `status-and-next-steps.md`, `centralize-plan.md`, `step4-server.md` (এগুলোর অনেক অংশ এখন পুরনো)।

## ১. নিয়ম

- `app.cashbookbd.com` live SaaS — কখনো staging-এর সাথে মেশানো যাবে না।
- React app-এ browser-এর `alert/confirm/prompt` নয়; `ConfirmModal` বা `confirmDialog`।
- কোনো password বা key এই ফাইলে বা chat-এ লেখা যাবে না।
- CloudPanel-এ কোনো database user **Edit** করলে client database-এর বাড়তি অনুমতি চুপচাপ মুছে যেতে পারে।
- `/root/eworld-move.sh` আর nginx-এর `tenant-kbr-*.conf` হলো **template** — মোছা যাবে না।

## ২. গঠন

```
web:    accounts-<client>.cashbookbd.com  → /var/www/accounts-live (একটিই frontend)
                                             /api, ছবি → central-live
mobile: <client>.cashbookbd.com           → central-live
                                             host দেখে database বাছাই (tenants table)
```

| কী | মান |
|---|---|
| Server | 217.154.172.145, CloudPanel, Ubuntu, MariaDB 11.4, 1.8 GB RAM + 2 GB swap, disk 77 GB |
| DNS | Cloudflare, proxied (server-এর certificate কড়াভাবে যাচাই হয় না) |
| API branch | `live-central` (repo `cashbook_api`) — **auto-deploy নেই** |
| Frontend branch | `react-live` (repo `cashbookbd_react`) — push করলে GitHub Actions `live-central-deploy.yml` |
| Staging | `apistaging` → `central.cashbookbd.com`; `react-staging` → `accounts-staging` (auto-deploy) |
| Live install | `/home/cashbookbd-central-live/htdocs/central-live.cashbookbd.com`, PHP 8.4, php-fpm 19022, root `.../public` (অবশ্যই `public`, না হলে `.env` খুলে যায়) |
| Central DB | `cashbookcentrallive` (table `tenants`), user `centralliveuser`@`%` (password live `.env`-এ) |
| `.env` বিশেষ মান | `TENANCY_ENABLED=true`, `CENTRAL_DB_DATABASE=cashbookcentrallive`, `TENANT_ADMIN_HOST=accounts-admin.cashbookbd.com`, `PLATFORM_DATABASES=apptenant`, `TRIGGER_DEFINER=centralliveuser@%` |

`main` / `react-main`-এ push করলে central-এর client-রা **নতুন code পায় না**।

### live API হালনাগাদ (server-এ)
```bash
cd /home/cashbookbd-central-live/htdocs/central-live.cashbookbd.com && git -c safe.directory='*' pull --ff-only origin live-central && chown -R cashbookbd-central-live:cashbookbd-central-live . 
```
`composer.json` বদলালে `composer install --no-dev -o`; schema বদলালে site user হয়ে `php8.4 artisan tenants:run patch:add-unit-type --all` (আগে backup)।

## ৩. Tenant তালিকা

প্রতিটির database `<নাম>tenant`, ঠিকানা `<নাম>.cashbookbd.com` ও `accounts-<নাম>.cashbookbd.com`:

`kbr, kbs, eworld, ppd, rmr, sinthia, gme, krf, scn, aft, kps, mbdpp, nibirnirman`

- `app`: database `apptenant`; ঠিকানা `app.cashbookbd.com` (web) ও `my.cashbookbd.com` (mobile API)। অনেক company এক database-এ।
- `accounts-admin`: database `cashbookadmin` — মালিকের admin (Tenants, Plan popup)। staging-এর demo data থেকে বানানো, অন্য সব user বন্ধ।
- `central-live` নামে একটি পরীক্ষার row আছে — Tenants পেজ থেকে **Switch off** করতে হবে।
- **যাচাই হয়নি:** পুরনো server user `cashbookbdemporium`, `cashbookbdnnold`, `cashbookbd-p…`-এর কোনো চালু site আছে কি না।

পুরনো database (`krishibitandatabase`, `myappsaasdatabase` ইত্যাদি) ও পুরনো site-এর কিছু মোছা হয়েছে, কিছু আছে — মোছার আগে যাচাই। `kbrrealestatedb`, `kbr.cashbookbd.com` site মোছা হয়েছে।

## ৪. নতুন client আনা

পুরনো site থেকে (একই server, `<code>.cashbookbd.com`):
```bash
bash /root/move.sh <code>     # DB বানায়, পুরনোটি maintenance-এ, কপি+row মিলানো, ফাইল, patch, nginx
bash /root/check.sh <code>    # পুরনো site মোছার আগে: refs: 0, missing=0
```
ব্যর্থ হলে পুরনো site নিজে থেকেই ফেরে। আবার চালানোর আগে আধা-ভরা `<code>tenant` database খালি করতে হবে।

`move.sh` `/root/eworld-move.sh`-কে sed করে `/root/<code>-move.sh` বানায়; nginx config বানায় `tenant-kbr-{api,web}.conf` থেকে; certificate কপি হয় `tenant-<code>-{api,web}.{crt,key}`-এ।

সম্পূর্ণ নতুন client (পুরনো site নেই): database বানানো ও app-এর table বসানো, `centralliveuser`-কে অনুমতি, `tenants`-এ দুটি row, DNS, nginx (`tenant-kbr-*` থেকে কপি), certificate। **এর script এখনো নেই।**

## ৫. nginx

- `/etc/nginx/accounts-live-app.conf` (সব `accounts-*` এটি include করে), `/etc/nginx/to-live.conf` (fastcgi → 19022, `public/index.php`)।
- `accounts-live-app.conf`-এর শেষ দুটি লাইন জরুরি, না হলে ছবি ভাঙে:
```nginx
location ^~ /public/  { rewrite ^/public/(.*)$ /$1 redirect; }
location ^~ /backend/ { root /home/cashbookbd-central-live/htdocs/central-live.cashbookbd.com/public; }
```
- `sites-enabled/tenant-<code>-{api,web}.conf`, `accounts-admin.cashbookbd.com.conf`।
- API config-এ `location ^~ /tenants/ { return 404; }` এবং static ফাইল না পেলে `try_files $uri @app;`।
- certificate গুলো **নিজে থেকে নবায়ন হয় না** (Cloudflare মেনে নেয়)। ভবিষ্যতে Cloudflare Origin Certificate বসানো ভালো।
- `accounts-staging-tenant.conf` self-signed certificate-এ চলছে (`accounts.staging.cashbookbd.com.crt` নামে)।
- পরিবর্তনের আগে কপি রাখা, `nginx -t` পাস না করলে reload নয়।

## ৬. MariaDB / RAM

- `zz-tenants.cnf` (`999-lowmem.cnf`-এর পাশে): `innodb_buffer_pool_size=384M`, `table_open_cache=800`, `table_definition_cache=800`। swap ১.৪G → ৩০০M।
- root password: `clpctl db:show:master-credentials` (user `-h 127.0.0.1` দিয়ে ঢোকে)।
- পরিকল্পনা: 8 GB plan-এ upgrade।

## ৭. Backup

### server (প্রতি রাত ৩টা)
`/etc/cron.d/cashbook-backup` → `/root/daily-backup.sh`: `tenants`-এর সব DB + central → `/root/backups/daily/<তারিখ>/` (১৪ দিন); ছবি → `/root/backups/files/` (`tenants/`, `app/`); log `/root/backups/daily.log` (`status=0` = সফল)।

### মালিকের PC (WSL, user `lutfor`)
- `/home/lutfor/database_backup.sh` → `/root/backups/daily/` থেকে `D:\Server\Database\Backups\backups\databases\central-daily\`
- `/home/lutfor/image_backup.sh` → **শুধু নতুন ফাইল** (flag `/home/lutfor/image_backup.flag`, server-এ `find -newerct`) → `D:\Server\Images\Backups\central\`
- cron সময় মালিক নিজে ঠিক করেন; WSL চালু থাকতে হয়।
- মাসে একবার পুরো মিলানো:
```bash
rsync -av --partial -e "ssh -i /home/lutfor/.ssh/id_rsa" root@217.154.172.145:/root/backups/files/ /mnt/d/Server/Images/Backups/central/
```

## ৮. বাকি কাজ

- [ ] **Backup যাচাই ও mail** (প্রস্তাবিত, বানানো হয়নি): `.scripts/server-monitor.sh`-এ `check_backup` — আজকের folder, সব DB-র ফাইল, `gzip -t` ও `Dump completed`, গতকালের চেয়ে ৩০%+ ছোট কি না, `daily.log` `status=0`, PC ২ দিন কিছু না নামালে (PC script সফল হলে server-এ সময়ের ছাপ)। server-এ monitor ও mail চালু কি না আগে যাচাই।
- [ ] মাসে একবার restore পরীক্ষা
- [ ] live API-র auto-deploy
- [ ] পুরনো client-দের `production-deploy.sh` (API `main`) ও `prod-multi-site.yml` (`react-main`) থেকে বাদ দেওয়া — `main`-এ push সব পুরনো entry-তে deploy করে, সাবধানে
- [ ] বাকি পুরনো site ও database মোছা (যাচাইয়ের পর)
- [ ] সরানোর পর client-দের login, ছবি, mobile app, `app`-এ registration ও payment যাচাই
- [ ] **`accounts-admin` billing কেন্দ্র** (মালিকের পরিকল্পনা): সব tenant-এর company, plan, মেয়াদ, কে টাকা দিল/দেয়নি এক পেজে; প্রতিটি DB থেকে সরাসরি পড়া (user কপি নয়), payment-এর হিসাব admin DB-তে; পরে online payment
- [ ] `server-setup.sh` ও `docs/server-migration-sequence.md` (API repo) central system অনুযায়ী হালনাগাদ — এখনো পুরনো
- [ ] staging-এর `accounts-central-app.conf`-এ `/public/`, `/backend/` নিয়ম (ছবি ভাঙা থাকার কথা)
- [ ] `tenants` থেকে পরীক্ষার row মোছা/বন্ধ; live-এ `/root/kbr-move.sh`-জাতীয় পুরনো script পরিষ্কার

## ৯. অন্য server-এ সরানো

শুধু RAM লাগলে একই provider-এ plan upgrade (আগে snapshot) — সরানোর দরকার নেই।

নতুন server হলে নিতে হবে: সব database (backup), DB user ও grant (`centralliveuser`, `centraluser`), ফাইল (`public/tenants`, `storage`), `.env` (`APP_KEY` সহ), `/var/www/accounts-live` ও `accounts-staging`, nginx config/include/certificate, cron ও `/root/*.sh`, MariaDB setting, `cashbookbd.com` website।

ক্রম:
1. CloudPanel, site, database বানানো (live install, staging, website)
2. পুরনো চালু রেখে code ও ছবি আগাম কপি
3. নতুন server-এ পরীক্ষা
4. পুরনো বন্ধ, শেষ database ও নতুন ছবি কপি
5. Cloudflare-এ শুধু IP বদল (ঠিকানা একই, mobile app-এ কিছু নয়)
6. GitHub secret (`REACT_MAIN_HOST` ইত্যাদি), deploy key, PC backup script-এর IP
7. পুরনো server অন্তত ১ সপ্তাহ রাখা

সরানোর আগে server থেকে এই script-গুলোর কপি নেওয়া: `/root/move.sh`, `check.sh`, `eworld-move.sh`, `daily-backup.sh` (এগুলো কোনো repo-তে নেই)।

## ১০. নতুন VPS-এ Claude-কে দিয়ে কাজ করানো (মালিকের পরিকল্পনা, ২০২৬-১২-১৭)

মালিক নতুন VPS নিলে Claude নিজেই SSH দিয়ে server সাজাতে, database বসাতে, script লিখতে ও migration করতে পারে।

- **password chat-এ দেওয়া হবে না।** PC-তে আলাদা SSH key বানানো → server-এ শুধু public key → Claude-কে IP ও user নাম। কাজ শেষে public key মুছে দিলে প্রবেশ বন্ধ।
- নিজে করবে: দেখা, install, নতুন database, কপি, পরীক্ষা।
- আগে অনুমতি নেবে: কিছু মোছা, চালু service বন্ধ, DNS ঘোরানো।
- মালিক নিজে করবেন: password বসানো, কেনাকাটা, account খোলা।
- চালু server-এ প্রবেশ দিলে আগে backup।
- ক্রম: অংশ ৯ দেখুন (পুরনো server চালু রেখে সাজানো ও পরীক্ষা, শেষে Cloudflare-এ IP বদল)।

## ১১. ১৭ ডিসেম্বরে যা যোগ হলো

- `accounts-admin` → Server Management: **User Activity** (live, login log, companies, idle, falling, suspicious, force logout), **Billing** (মেয়াদ, payment, ইতিহাস, রসিদ, Plan popup-এ টাকা লেখা), **Announcements** (সব client-এর notification), Server Health-এ প্রতি client-এর জায়গা।
- live API এখন **auto-deploy** হয়: `live-central` push → `.github/workflows/live-central-deploy.yml` (pull, backup, patch)। অংশ ২-এর "auto-deploy নেই" কথাটি আর খাটে না।
- cron (workflow বসায়): `cashbook-weekly` (রবিবার ৮টা সারাংশ mail), `cashbook-reminders` (প্রতিদিন ১০টা মেয়াদের SMS, Billing-এ চালু না করলে কিছু যায় না)।

### বাকি
- [ ] সাপ্তাহিক mail যায় কি না পরীক্ষা: `php8.4 artisan tenants:weekly-summary`
- [ ] SMS gateway-র API key `config/sms.php`-এ লেখা আছে — key বদলে শুধু server `.env`-এ রাখা
- [ ] bKash/Nagad online payment (merchant account লাগবে)
- [ ] backup যাচাই + server-এর বাইরে কপি
