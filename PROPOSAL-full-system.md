# BazarBondhu — Full System Proposal (A to Z)

তারিখ: ৩১ ডিসেম্বর ২০২৬
অবস্থা: Test / practice project, কিন্তু সম্পূর্ণ real system-এর মতো করে বানানো হবে।

## ১. লক্ষ্য

BazarBondhu-কে static practice site থেকে সম্পূর্ণ e-commerce system-এ রূপ দেওয়া:

- Customer: পণ্য দেখা, search, filter, cart, checkout, account/login, নিজের অর্ডার দেখা
- Payment: bKash / Nagad / Cash on Delivery, payment verify
- Admin: login, dashboard, পণ্য/category manage, অর্ডার manage (status বদল), payment verify, settings
- Database: Supabase (PostgreSQL), সব data live

## ২. Technology

| অংশ | ব্যবস্থা | খরচ |
|---|---|---|
| Website (frontend) | এখনকার React site, GitHub Pages | Free |
| Database | Supabase PostgreSQL (500 MB free) | Free |
| Login system | Supabase Auth (email + password) | Free |
| ছবি storage | Supabase Storage (1 GB free) | Free |
| Payment-এর গোপন কাজ | Supabase Edge Functions (server-side, secret key browser-এ যাবে না) | Free |
| অর্ডার notification | WhatsApp link (এখনকার মতো) | Free |

## ৩. Database-এর table

- `profiles` — user-এর নাম, মোবাইল, ঠিকানা, role (customer / admin)
- `categories` — ৬টি category, ছবি, ক্রম
- `products` — নাম, category, দাম, একক, ছবি, বিবরণ, stock আছে/নেই, featured
- `orders` — customer, মোট টাকা, delivery charge, payment method, payment status, order status, ঠিকানা
- `order_items` — কোন অর্ডারে কোন পণ্য, কতটা, কোন দামে
- `payments` — method (bKash/Nagad/COD), TrxID, টাকা, verify অবস্থা, কে verify করল
- `settings` — দোকানের নাম, WhatsApp নম্বর, delivery charge, bKash/Nagad নম্বর

## ৪. Order status flow

`pending` (নতুন অর্ডার) → `confirmed` → `in_progress` (প্রস্তুত হচ্ছে) → `delivered` (complete)
যেকোনো ধাপে `cancelled` করা যাবে। Admin dashboard-এ প্রতিটা status-এর আলাদা তালিকা ও সংখ্যা দেখা যাবে।

Payment status আলাদা: `unpaid` → `paid` / `failed` / `refunded`।

## ৫. Customer যা যা পাবে

- Account খোলা / login / logout, password ভুলে গেলে reset
- Cart (login ছাড়াও চলবে), checkout-এ নাম/মোবাইল/ঠিকানা
- Payment বেছে নেওয়া: bKash, Nagad, অথবা Cash on Delivery
- অর্ডার শেষে order number, নিজের account-এ অর্ডারের অবস্থা দেখা
- WhatsApp-এ অর্ডার পাঠানোর সুবিধা আগের মতোই থাকবে

## ৬. Admin যা যা পাবে

- শুধু admin email দিয়ে login (অন্য কেউ admin হতে পারবে না, নতুন signup-এ সবাই customer)
- Dashboard: আজকের অর্ডার, মোট বিক্রি, pending অর্ডার, কম stock — এক নজরে
- পণ্য: যোগ, বাদ, দাম/ছবি/বিবরণ বদল, stock on/off, featured on/off
- Category: যোগ, বাদ, ক্রম বদল
- অর্ডার: তালিকা, বিস্তারিত, status বদল (pending/confirmed/in progress/delivered/cancelled)
- Payment: TrxID দেখে verify করা, paid/unpaid চিহ্ন
- Settings: delivery charge, bKash/Nagad নম্বর, WhatsApp নম্বর

## ৭. Payment — সত্যি অবস্থা ও ৩টি পথ

### পথ A: Manual verify (এখনই সম্ভব, free)
Customer checkout-এ bKash/Nagad নম্বর দেখবে, নিজের app থেকে Send Money / Payment করে TrxID বসাবে। অর্ডার `pending payment` হয়ে admin-এর কাছে যাবে। Admin নিজের bKash/Nagad app-এ টাকা এসেছে কিনা দেখে এক click-এ `paid` করবে। বাংলাদেশের ছোট online shop-গুলো এভাবেই চালায়।

### পথ B: Sandbox / test automation (practice-এর জন্য)
Payment gateway-এর test (sandbox) ব্যবস্থা দিয়ে পুরো automatic flow বানানো ও পরীক্ষা করা যাবে — customer payment page-এ যাবে, payment হবে, system নিজে verify করে অর্ডার `paid` করবে। কিন্তু এটা test টাকা, আসল টাকা আসবে না।

### পথ C: আসল automatic gateway (কাগজপত্র লাগবে)
আসল টাকা automatic verify হতে হলে merchant account লাগবেই:
- **bKash সরাসরি**: merchant account, trade licence, TIN, NID, bank account; অনুমোদনের পর API key। প্রতি payment-এ প্রায় ১.৫% ফি (চুক্তিতে ঠিক হয়)।
- **SSLCommerz** (bKash+Nagad+card একসঙ্গে): এককালীন setup ফি ২৫,৫০০ টাকা, প্রতি payment-এ ২.৫%; trade licence, TIN, DBID, bank account লাগে।

Personal bKash নম্বরে automatic verify-এর কোনো official ব্যবস্থা নেই — SMS পড়ে verify করার unofficial পদ্ধতি ঝুঁকিপূর্ণ ও নিয়মবিরুদ্ধ হতে পারে, সেটা করা হবে না।

**সুপারিশ:** Test project হিসেবে A + B দুটোই বানানো হোক — manual verify আসলভাবে চলবে, আর sandbox দিয়ে full automation-এর flow তৈরি থাকবে। পরে merchant account হলে শুধু আসল key বসালেই C চালু হবে, নতুন করে বানাতে হবে না।

## ৮. Security নিয়ম

- সবাই শুধু পণ্য দেখতে পারবে; data বদলাতে পারবে শুধু admin (Row Level Security)
- Customer শুধু নিজের অর্ডার দেখতে পারবে, অন্যেরটা নয়
- Payment-এর secret key কখনো browser/code-এ নয়, শুধু server-side (Edge Function)
- দাম সবসময় database থেকে হিসাব হবে, customer browser থেকে দাম বদলাতে পারবে না
- Admin account একটাই, signup দিয়ে admin হওয়ার পথ বন্ধ

## ৯. সীমাবদ্ধতা (free plan)

- ৭ দিন ব্যবহার না হলে Supabase project pause হয়; dashboard থেকে resume করতে হয়। Site-এ fallback রাখা হবে যাতে তখনো পণ্য দেখা যায়।
- Automatic backup নেই; admin থেকে data export-এর ব্যবস্থা রাখা হবে।
- GitHub Pages practice-এর জন্য; আসল ব্যবসা হলে hosting বদলাতে হবে।

## ১০. কাজের ধাপ

1. Supabase account ও project (মালিক নিজে খুলবেন, business email দিয়ে)
2. Database table + security নিয়ম + এখনকার ১৮ পণ্য ঢোকানো
3. Site-কে database-এর সঙ্গে connect (পণ্য live আসবে)
4. Customer login + checkout + অর্ডার জমা
5. Admin login + dashboard + পণ্য/অর্ডার manage
6. Payment: manual TrxID verify + sandbox automation
7. পুরো system test (অর্ডার থেকে delivery পর্যন্ত) ও live deploy

## ১১. শুরু করার আগে মালিকের সিদ্ধান্ত

1. Supabase account খোলা (business email: kenabecha.digital@gmail.com প্রস্তাবিত)
2. Payment পথ: A + B (সুপারিশ) নাকি শুধু A
3. Customer login বাধ্যতামূলক, নাকি guest checkout-ও থাকবে (সুপারিশ: দুটোই)
4. Delivery charge কত / কোন এলাকায় delivery (আসল তথ্য মালিক দেবেন, বানানো হবে না)
5. bKash/Nagad কোন নম্বরে টাকা নেওয়া হবে (manual verify-এর জন্য)
