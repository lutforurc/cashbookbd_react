# Deploying the Next.js websites

> ⚠️ **Nothing here has been applied.** No production routing, DNS or server
> change has been made. This is the staged plan, and it is applied to **staging
> first**. Do not enable it for a tenant until that tenant's local and staging
> tests pass.

---

## 1. URL mapping (the decision to review first)

A website belongs to exactly one `company_id` in its installation's database
(`site_sites.company_id` is UNIQUE). A public request is mapped to a company by
**host alone**, in two explicit rules:

1. a **verified custom domain** on the site row (exact host match), or
2. **`<subdomain>.<SITE_DOMAIN>`** — the host's single label against the site's
   stored `subdomain` (UNIQUE per database).

There is **no** "only one site, so it must be this one" rule. The resolver was
changed to remove it (`app/Services/Site/SiteResolver.php`): a count-based
fallback would let one host answer for whichever company happened to be alone,
which is a cross-company leak in a multi-company database.

### Per-tenant installation (one company per database)

| What | Host | How it resolves |
| --- | --- | --- |
| Public website | `https://aft.cashbookbd.com/` | rule 2 — stored `subdomain` = `aft` (the install's own label) |
| Admin / app | same host | `/login`, `/accounts/*`, `/site/*`, `/api/*`, `/up` |

`/` is the website when published, otherwise it redirects to `/login` — exactly
as before. This is unchanged behaviour; the tenant's site simply stores the
installation's own host label as its subdomain.

### Multi-company installation (`my.cashbookbd.com`, database `myappsaasdatabase`)

**Proposed: one subdomain per company.**

| What | Host | How it resolves |
| --- | --- | --- |
| Company A website | `https://<company-a-slug>.cashbookbd.com/` | rule 2 — `site_sites.subdomain` = `company-a-slug` |
| Company B website | `https://<company-b-slug>.cashbookbd.com/` | rule 2 — `site_sites.subdomain` = `company-b-slug` |
| Optional custom domain | `https://www.company-a.com/` | rule 1 — verified `custom_domain` |
| Admin / app (all companies) | `https://my.cashbookbd.com/` | `my` is a reserved label; it never serves a company site |

Why this shape:

- `site_sites.subdomain` is already UNIQUE, so the mapping cannot be ambiguous or
  collide between companies.
- It is the same rule the per-tenant fleet already uses — one resolver, one
  mental model.
- Custom domains keep working for companies that want their own domain.
- The install's own host (`my.…`) stays reserved for the admin app, so a company
  can never accidentally claim it.

**What this needs that does not exist yet:** a wildcard DNS record /
reverse-proxy entry sending `*.<SITE_DOMAIN>` to the multi-company installation,
or a per-company DNS entry. That is a **DNS/routing change and is NOT made here.**
Until it exists, a company in the multi-company database is reachable in the
builder's preview but has no public host.

**Alternative considered and rejected:** path-based
`my.cashbookbd.com/sites/<slug>/…`. It collides with the application's own paths,
breaks canonical URLs and the app/site split in nginx, and makes robots/sitemap
per-company harder. Not recommended.

---

## 2. Build — on GitHub only

`.github/workflows/website-next.yml` (manual, `workflow_dispatch`) builds on the
GitHub runner and uploads `website-next.tar.gz` (standalone server + `.next/static`
+ `public/`). **The deploy server never builds**: 1.8 GB RAM, already swapping.

The `deploy` job is **off** until the repo variable `WEBSITE_NEXT_DEPLOY` is
`true`. With it on, enter the tenants (CloudPanel users, space separated): the job
copies the tarball, extracts it beside the live copy, swaps, restarts
`website-next@<user>`, and rolls back to `app.old` if the process does not answer.

`.scripts/production-deploy.sh` (API repo) has the same step, also **off**:
`WEBSITE_NEXT_DEPLOY=1 WEBSITE_NEXT_TARBALL=/path/website-next.tar.gz`. Tenants
without the one-time setup below are skipped.

Laravel: `patch:add-unit-type` creates every missing `site_*` table **and**
`website_templates` / `website_template_revisions` (needed by
`website-templates:sync`). Nothing is altered or dropped.

---

## 3. Hosting per tenant (one-time setup)

| CloudPanel user | Next.js `PORT` | Internal API port |
| --- | --- | --- |
| cashbookbdstaging | 3100 | 8100 |
| cashbookbdaftrading | 3101 | 8101 |
| cashbookbdmysaasuser | 3102 | 8102 |
| cashbookbdnibirnirman | 3103 | 8103 |
| cashbookbdsinthia | 3104 | 8104 |
| cashbookbdkrf | 3105 | 8105 |
| cashbookbdkps | 3106 | 8106 |
| cashbookbdscn | 3107 | 8107 |
| cashbookbdgme | 3108 | 8108 |
| cashbookbdmbdpp | 3109 | 8109 |
| cashbookbdrmr | 3110 | 8110 |
| cashbookbdkrishibitanshop | 3111 | 8111 |
| cashbookbdeworld | 3112 | 8112 |
| cashbookbdkbr | 3113 | 8113 |
| cashbookbdemporium | 3114 | 8114 |
| cashbookbd-ppd | 3115 | 8115 |

The same map is in the workflow's `port_of()`; change both together.

Per tenant:

1. `mkdir /home/<user>/website-next` and write `.env.production` there from
   [`env/.env.production.example`](env/.env.production.example), with
   `PORT=<Next port>` and `LARAVEL_INTERNAL_URL=http://127.0.0.1:<internal API port>`.
   `chown -R <user>:<user>` and `chmod 600 .env.production`.
2. Once per server: [`systemd/tenant-website-next.service`](systemd/tenant-website-next.service)
   → `/etc/systemd/system/website-next@.service`, `systemctl daemon-reload`.
3. Node 22 at `/usr/bin/node`.
4. Run the workflow for that tenant, then `systemctl enable website-next@<user>`.

The process binds 127.0.0.1 only and is capped at 320 MB.

---

## 4. Reverse proxy (nginx / CloudPanel)

- [`nginx/tenant-phase1.conf`](nginx/tenant-phase1.conf) — public site in Next.js, builder still Blade.
- [`nginx/tenant-phase2.conf`](nginx/tenant-phase2.conf) — builder in Next.js too.
- [`nginx/multi-company.conf`](nginx/multi-company.conf) — `my.cashbookbd.com` serving every company subdomain.
- [`nginx/tenant-internal-api.conf`](nginx/tenant-internal-api.conf) — a separate
  `127.0.0.1:<internal port>` server that Next.js reads the public site API through.

Host safety (all three must be in place):

- The vhost sets `Host`, `X-Site-Host`, `X-Forwarded-Host`, `X-Forwarded-Proto` to
  nginx's own values on every `proxy_pass`; Next.js reads only `Host`.
- In CloudPanel's `location ~ \.php$` block: `fastcgi_param HTTP_X_SITE_HOST $host;`
- Laravel (`ResolveSite`) trusts `X-Site-Host` only from 127.0.0.1.

Security headers (CSP with `frame-ancestors 'self'`, X-Frame-Options,
Referrer-Policy, nosniff) come from `next.config.mjs`.

---

## 5. Custom domains and subdomains (what the app enforces)

- Subdomain: lower-case letters, digits, hyphen; reserved labels refused (admin
  hosts, every tenant label, brand words — `SiteResolver::CLAIM_RESERVED` +
  `config/site.php`). Changing it needs `site.publish`.
- Custom domain: must be a real hostname, never `*.cashbookbd.com`, unique.
  It is **not served** until verified: the company adds a TXT record
  `_cashbook-verify.<domain>` = the value shown in the builder, then presses
  Verify (`POST /api/site/setup/verify-domain`).

---

## 6. মালিকের চেকলিস্ট — DNS, সার্টিফিকেট, চালু করা (ক্রম অনুযায়ী)

সব কাজ আগে **staging**-এ, তারপর একটি একটি করে tenant-এ।

**ক. DNS (Cloudflare বা যেখানে cashbookbd.com আছে)**

1. একটি wildcard রেকর্ড যোগ করুন: `*.cashbookbd.com` → সার্ভারের IP (A রেকর্ড)।
   আগের নির্দিষ্ট রেকর্ডগুলো (aft, kps, my, staging …) যেমন আছে থাকবে — নির্দিষ্ট
   রেকর্ড সবসময় wildcard-এর আগে কাজ করে।
2. `dig anything.cashbookbd.com` দিয়ে দেখুন IP ঠিক আসছে কিনা।

**খ. Wildcard সার্টিফিকেট (`*.cashbookbd.com`)** — দুটির একটি নির্বাচন করুন:

- **Cloudflare Origin Certificate** (proxy চালু থাকলে সহজ): Cloudflare → SSL/TLS →
  Origin Server → Create Certificate → `*.cashbookbd.com` ও `cashbookbd.com`।
  CloudPanel-এ সাইটের SSL-এ "Import" করে বসান। Cloudflare-এ SSL mode **Full (strict)**।
- **Let's Encrypt DNS-01**: wildcard-এর জন্য HTTP যাচাই চলে না, DNS যাচাই লাগে।
  `certbot` + Cloudflare DNS plugin (API token, শুধু DNS edit অনুমতি) দিয়ে
  `-d '*.cashbookbd.com' -d cashbookbd.com`। নবায়ন স্বয়ংক্রিয় হয় কিনা
  `certbot renew --dry-run` দিয়ে দেখুন।

**গ. প্রতিটি custom domain-এর সার্টিফিকেট**

1. কোম্পানি বিল্ডারে ডোমেইন লেখে, দেখানো TXT রেকর্ড
   (`_cashbook-verify.<domain>`) তাদের DNS-এ যোগ করে, তারপর Verify চাপে।
2. Verified হওয়ার পর কোম্পানি তাদের ডোমেইনের A রেকর্ড আমাদের সার্ভারের IP-তে দেয়।
3. আপনি CloudPanel-এ সেই tenant-এর সাইটে domain alias যোগ করে Let's Encrypt
   সার্টিফিকেট নেন (A রেকর্ড আসার পরেই HTTP যাচাই কাজ করবে)।
4. Verified না হলে ডোমেইনে ওয়েবসাইট দেখাবে না — এটা ইচ্ছাকৃত।

**ঘ. সার্ভার (প্রতি tenant, staging দিয়ে শুরু)**

1. অংশ ৩-এর এককালীন সেটআপ (env ফাইল, systemd unit, Node 22)।
2. `nginx/tenant-internal-api.conf` বসান (নিজের ফাইলে), `nginx -t`, তারপর reload।
3. CloudPanel vhost-এ `tenant-phase1.conf`-এর অংশ যোগ করুন এবং php location-এ
   `fastcgi_param HTTP_X_SITE_HOST $host;`। `nginx -t`, তারপর reload।
4. GitHub-এ repo variable `WEBSITE_NEXT_DEPLOY` = `true` দিন, workflow চালান
   (tenant: `cashbookbdstaging`)।
5. যাচাই করুন: হোম পেজ, `/products`, `/contact`, `/sitemap.xml`, `/robots.txt`;
   `/login`, `/accounts/*`, `/site/*` আগের মতো Laravel-এ যাচ্ছে কিনা;
   ব্রাউজারে response header-এ `Content-Security-Policy` আছে কিনা।
6. সব ঠিক থাকলে `tenant-phase2.conf` (বিল্ডারও Next.js-এ) — আবার যাচাই।
7. তারপর একই ধাপ এক এক করে অন্য tenant-এ। `my.cashbookbd.com`
   (multi-company) সবার শেষে, wildcard DNS ও সার্টিফিকেট তৈরি হওয়ার পর।

**ফেরত যাওয়া (rollback)**: `/home/<user>/website-next/app.old` আগের সংস্করণ।
`app` ও `app.old` অদলবদল করে `systemctl restart website-next@<user>`। nginx-এ
phase 1 ফিরিয়ে দিলে পুরোনো Blade বিল্ডার আবার চলে।
