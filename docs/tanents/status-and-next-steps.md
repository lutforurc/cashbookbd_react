# Centralize tenants — বর্তমান অবস্থা ও বাকি কাজ (২০২৬-১২-১৬)

পূর্ণ নকশা: `centralize-plan.md` · সার্ভার ধাপ: `step4-server.md` · nginx: `nginx-wildcard.conf`

## Repo
- API `cashbook_api`: `apistaging` = `centralize-tenants-api` = `94ea751e` (push করা)।
- React `cashbookbd_react`: `react-staging`, commit `10d02de1` (Server Management পেজ Platform tab bar থেকে সরানো) push করা (২০২৬-১২-১৬)।
- Local API `.env`: `TENANCY_ENABLED=false` (true হলে local login-এ "Network error")।

## Deploy
- `apistaging` push → `.scripts/staging-deploy.sh` central install update করে ও `tenants:run` patch চালায়। ফল: server-এর `/root/deploy-run.log`, `/root/deploy-run.status`।
- `react-staging` push → GitHub Actions build (`VITE_API_URL` খালি) → `/var/www/accounts-staging`।

## Server (217.154.172.145, CloudPanel, 1.8 GB RAM + 2 GB swap)
- API: `/home/cashbookbd-central/htdocs/central.cashbookbd.com` (user `cashbookbd-central`, PHP 8.4, php-fpm `127.0.0.1:19021`)।
- DB user `centraluser` (password server-এর `/root/centraluser.pass`-এ)।
- Database: `cashbookcentral` (table `tenants`), `stagingtenant`।
- `.env`: `TENANCY_ENABLED=true`, `TENANT_ADMIN_HOST=accounts-staging.cashbookbd.com`, `APP_URL`-এ "staging" আছে (তাই demo login button দেখায়)।
- nginx: `/etc/nginx/sites-enabled/accounts-staging-tenant.conf`; এটি `/etc/nginx/accounts-central-app.conf` ও `/etc/nginx/to-central.conf` include করে। **মোছা যাবে না।**
- `central.cashbookbd.com`-এর root পুরো project; `.env` `/etc/nginx/deny-central.conf` দিয়ে বন্ধ। CloudPanel vhost নতুন করে লিখলে include আবার বসাতে হবে।
- RAM tuning করা: MariaDB `999-lowmem.cnf`, Varnish 192m, php-fpm `pm.max_children=8` (backup `/root/pool.d.bak`)।
- `/root/reset-stagingtenant.sh` **আর চালানো যাবে না।**

## হয়ে গেছে
- [x] Staging tenant system (`accounts-staging.cashbookbd.com`)
- [x] Server Management মেনু: Tenants (add/edit/বন্ধ; delete ও DB তৈরি নেই), Server Health, Refusal Counts — শুধু admin host-এ, অনুমোদিত email-এর owner

## ছোট কাজ
- [ ] শেষ API deploy `status=0` কি না দেখা
- [x] React commit `10d02de1` push (২০২৬-১২-১৬)
- [ ] `tenants` থেকে test row `central`, `accounts-central` মোছা; `accounts-central` site আর লাগে না
- [ ] Google OAuth origin-এ `https://accounts-staging.cashbookbd.com` যোগ
- [ ] আসল ব্যবহার দেখে opcache (এখন 768M) ছোট করা

## আসল client নেওয়ার আগে (ঠিকানা: `accounts-<client>.cashbookbd.com`)
- [ ] আলাদা live install, যাতে `apistaging` push client-এর কাছে না যায়
- [ ] `PlatformAdmin` ঠিক করা: এখন প্রতিটি tenant-এর company 1 platform operator (নিজেকে যেকোনো plan দিতে পারে)। শুধু `TENANT_ADMIN_HOST`-এ সীমিত করতে হবে
- [ ] `TRIGGER_DEFINER` একটি স্থায়ী DB user-এ
- [ ] `accounts-*` wildcard SSL ও nginx
- [ ] `/public/tenants/` সরাসরি access বন্ধ
- [ ] Backup, বেশি RAM (2 vCPU / 8 GB plan)

## প্রতি client-এ
1. Backup
2. DB access দেওয়া
3. preflight + patch
4. upload কপি: `public/tenants/<db>`, `storage/app/tenants/<db>`
5. `tenants` table-এ row যোগ
6. পরীক্ষা
7. পুরনো site বন্ধ

সাথে দেখতে হবে: mobile app ও attendance device-এর URL, `<client>.cashbookbd.com`-এর Blade user।

## সিদ্ধান্ত: live আলাদা থাকবে (২০২৬-১২-১৬)

`https://app.cashbookbd.com` live SaaS, অনেক customer-এর আসল data। **কোনো অবস্থাতেই staging-এর সাথে মেশানো যাবে না।**

- Frontend `react-main` থেকে, API `my.cashbookbd.com` `main` থেকে। `apistaging` / `react-staging` push এতে যায় না।
- Live-এর database বা upload file staging-এ কপি হবে না, পরীক্ষার জন্যও না।
- Live ও staging-এর DB user একে অন্যের DB দেখতে পাবে না।
- Tenancy-তে আনলে এর পুরো database **একটি tenant** (customer-রা company হিসেবেই থাকবে)। সরানো হবে **সবার শেষে**।
- Live-এ `TENANT_ADMIN_HOST=app.cashbookbd.com`, যাতে platform admin ক্ষমতা থাকে (`PlatformAdmin` ঠিক করার সময় খেয়াল রাখতে হবে)।

## প্রস্তাব: script, install ও tenant

- নতুন script লাগবে না: staging `staging-deploy.sh` (`apistaging`), live `production-deploy.sh` (`main`)।
- Live-এর আলাদা central install ও আলাদা central DB। `production-deploy.sh`-এ যোগ হবে, demo flag ছাড়া `tenants:run`। সরানো client-এর পুরনো entry বাদ যাবে।
- Tenancy code এখনো `main`-এ নেই।
- Staging-এ দুটি tenant: `stagingtenant` (demo সহ) ও `accounts-staging2` (demo ছাড়া, শুধু বানানো test data)। দেখতে হবে: login/data/upload আলাদা থাকা, patch দুটিতেই চলা, একটি বন্ধ করলে অন্যটি চালু থাকা, এক tenant-এর owner অন্যটির কিছু করতে না পারা।
- ক্রম: দ্বিতীয় tenant → `PlatformAdmin` ঠিক করা → পরীক্ষা → `main`-এ merge → live install → প্রথমে একটি ছোট client।

## ২০২৬-১২-১৬: যা যোগ হলো

- [x] `PlatformAdmin`: tenancy-তে শুধু admin host-এর database-এ platform operator; Server Health / Tenants gate-ও একই নিয়মে (request host নয়)।
- [x] Tenants পেজে প্রতি client-এর **Plan** popup: company, plan, মেয়াদ, অপেক্ষমাণ payment approve/reject (`TenantPlanController`)।
- [ ] Staging-এ **দ্বিতীয় tenant** (আলাদা DB) বানিয়ে Plan popup ও data আলাদা থাকা পরীক্ষা।
- [ ] তারপর: আলাদা live central install (admin host `app.cashbookbd.com`), `main`-এ merge, প্রথমে kbr।
- kbr: আসল client, staging-এ যাবে না। backup নেওয়া হয়েছে (server `/root/backups/`, PC `F:\All_Database\backups\`)। কপি করতে হবে `public/{images,company_image,project_voucher,assets}` (মোট ~14 MB)। একই VPS, RAM চাপে; live-এর আগে upgrade করা ভালো।
