# BazarBondhu

আপনার প্রতিদিনের বাজারের সঙ্গী — Grocery & Daily Essentials-এর একটি
personal / practice e-commerce website।

- React + TypeScript + Vite + CSS
- Mobile-first, responsive, বাংলা ভাষা
- কোনো backend বা database নেই
- GitHub Pages-এ ফ্রি হোস্টিংয়ের জন্য তৈরি
- পুরো site-এ `noindex, nofollow` দেওয়া আছে

## যা যা কাজ করে

- পণ্যের তালিকা, ক্যাটাগরি অনুযায়ী filter, search ও সাজানো (sort)
- বাছাই করা (featured) পণ্য
- পণ্যের বিস্তারিত (product details) ও পরিমাণ বেছে কার্টে যোগ
- Shopping cart: পরিমাণ বাড়ানো/কমানো, বাদ দেওয়া, মোট হিসাব
- Cart ও পছন্দের তালিকা browser-এ (localStorage) থেকে যায়
- Checkout form (নাম, মোবাইল, ঠিকানা, নোট) থেকে WhatsApp-এ অর্ডার
- Messenger-এ অর্ডারের লেখা copy করে পাঠানোর ব্যবস্থা

Backend না থাকায় login, online payment বা order tracking নেই —
সেগুলো কাজ করছে বলে দেখানোও হয়নি।

## নিজের তথ্য বসানো

### ১. WhatsApp ও Messenger

`src/config.ts` ফাইলে বসান:

- `whatsappNumber` — দেশের কোডসহ নম্বর, যেমন `"8801XXXXXXXXX"`-এর
  জায়গায় আসল নম্বর
- `messengerUrl` — যেমন `"https://m.me/your-page-username"`

নম্বর না বসানো পর্যন্ত WhatsApp/Messenger বোতামে ক্লিক করলে
সাইট জানিয়ে দেবে যে নম্বর বসাতে হবে — ভাঙা লিংকে যাবে না।

### ২. পণ্য যোগ করা ও দাম বসানো

`src/products.ts` ফাইলে পণ্যের তালিকা আছে। প্রতিটি পণ্যে:

- `name` — পণ্যের নাম
- `category` — ৬টি ক্যাটাগরির একটি
- `price` — দাম (টাকা); দাম না বসালে `null` রাখুন, তখন
  "দাম জানতে যোগাযোগ করুন" দেখাবে
- `unit` — কেজি / লিটার / পিস / প্যাকেট
- `image` — ছবির পথ
- `description` — বিবরণ
- `featured: true` দিলে "বাছাই করা পণ্য"-তে দেখাবে

নতুন পণ্য যোগ করতে একই রকম আরেকটি `{ ... }` ব্লক যোগ করুন,
শুধু `id` আলাদা রাখুন।

এখনকার পণ্যগুলো practice-এর নমুনা কাঠামো — কোনো বানানো দাম,
অফার বা ডেলিভারি তথ্য দেওয়া হয়নি। আসল তথ্য নিজে বসিয়ে নিন।

### ৩. ছবি বদলানো

ছবি `public/images/` ফোল্ডারে রাখুন, তারপর `src/products.ts`-এ
`image: "images/ছবির-নাম.jpg"` লিখুন। এখন নমুনা হিসেবে SVG
illustration দেওয়া আছে।

## চালানো

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

## GitHub Pages-এ প্রকাশ

এই repository-তে `.github/workflows/deploy.yml` দেওয়া আছে।
`main` branch-এ push করলেই GitHub Actions build করে
GitHub Pages-এ deploy করবে।

প্রথমবার GitHub-এ repository-র **Settings → Pages**-এ গিয়ে
**Source: GitHub Actions** বেছে নিতে হতে পারে।

এরপর website পাওয়া যাবে:
`https://devmonowar.com/bazarbondhu/`

## Full system (Supabase) চালু করা

Code তৈরি আছে, শুধু Supabase connect করলেই live হবে:

1. supabase.com-এ account খুলে `bazarbondhu` নামে Free project তৈরি করুন (region: Singapore)। Database password লিখে রাখুন, কাউকে পাঠাবেন না।
2. Dashboard → SQL Editor-এ `supabase/schema.sql`-এর পুরো লেখা paste করে Run করুন (table, security, ৬ category ও ১৮ পণ্যের seed তৈরি হবে)।
3. Settings → API থেকে **Project URL** ও **anon public** key নিয়ে `src/config.ts`-এ `supabaseUrl` ও `supabaseAnonKey`-তে বসান। **service_role key কখনো বসাবেন না।**
4. Authentication → Users-এ নিজের email দিয়ে account তৈরি করুন, তারপর schema.sql-এর শেষের admin query চালিয়ে নিজেকে admin করুন।
5. Site-এ `#admin` খুলে পণ্যের দাম, bKash/Nagad নম্বর ও delivery charge বসান।

Payment: customer bKash/Nagad-এ টাকা পাঠিয়ে TrxID জমা দেবে; admin নিজের app-এ মিলিয়ে Approve করলেই payment paid হবে। বাকি সব automation।

বিস্তারিত পরিকল্পনা: `PROPOSAL-full-system.md`
