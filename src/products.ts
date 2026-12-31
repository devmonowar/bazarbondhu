// ============================================================
// BazarBondhu — পণ্যের তালিকা
//
// নতুন পণ্য যোগ করতে নিচের products তালিকায় একই রকম
// আরেকটি { ... } ব্লক যোগ করুন। প্রতিটি পণ্যের id আলাদা
// হতে হবে।
//
// price: দাম জানা থাকলে সংখ্যা লিখুন (যেমন price: 120),
//        দাম না বসালে price: null রাখুন — তখন সাইটে
//        "দাম জানতে যোগাযোগ করুন" দেখাবে।
// unit:  কেজি / লিটার / পিস / প্যাকেট ইত্যাদি।
// image: ছবি public/images/ ফোল্ডারে রেখে এখানে
//        "images/ছবির-নাম.jpg" লিখুন।
// featured: true দিলে পণ্যটি "বাছাই করা পণ্য"-তে দেখাবে।
//
// নিচের পণ্যগুলো practice-এর জন্য দেওয়া নমুনা কাঠামো।
// আসল পণ্যের নাম, দাম ও ছবি নিজে বসিয়ে নিন।
// ============================================================

export const categories = [
  { name: "মুদি", en: "Grocery Essentials", image: "images/grocery.svg" },
  { name: "তাজা পণ্য", en: "Fresh Products", image: "images/fresh.svg" },
  { name: "দুগ্ধ ও বেকারি", en: "Dairy & Bakery", image: "images/dairy.svg" },
  {
    name: "শুকনো খাবার ও পানীয়",
    en: "Snacks & Drinks",
    image: "images/snacks.svg",
  },
  { name: "ঘরোয়া পণ্য", en: "Home Essentials", image: "images/household.svg" },
  {
    name: "ব্যক্তিগত যত্ন ও শিশু পণ্য",
    en: "Personal & Baby Care",
    image: "images/personal-care.svg",
  },
] as const;

export type CategoryName = (typeof categories)[number]["name"];

export interface Product {
  id: number;
  name: string;
  category: CategoryName;
  /** দাম (টাকা)। দাম না বসালে null রাখুন। */
  price: number | null;
  unit: string;
  image: string;
  description: string;
  featured?: boolean;
}

export const products: Product[] = [
  // ---- মুদি ----
  {
    id: 1,
    name: "চাল",
    category: "মুদি",
    price: null,
    unit: "কেজি",
    image: "images/grocery.svg",
    description: "প্রতিদিনের খাবারের জন্য চাল। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
    featured: true,
  },
  {
    id: 2,
    name: "ডাল",
    category: "মুদি",
    price: null,
    unit: "কেজি",
    image: "images/grocery.svg",
    description: "নিত্যপ্রয়োজনীয় ডাল। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },
  {
    id: 3,
    name: "তেল",
    category: "মুদি",
    price: null,
    unit: "লিটার",
    image: "images/grocery.svg",
    description: "রান্নার তেল। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },

  // ---- তাজা পণ্য ----
  {
    id: 4,
    name: "তাজা শাকসবজি",
    category: "তাজা পণ্য",
    price: null,
    unit: "কেজি",
    image: "images/fresh.svg",
    description: "মৌসুমি শাকসবজি। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
    featured: true,
  },
  {
    id: 5,
    name: "ফল",
    category: "তাজা পণ্য",
    price: null,
    unit: "কেজি",
    image: "images/fresh.svg",
    description: "তাজা ফল। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },
  {
    id: 6,
    name: "ডিম",
    category: "তাজা পণ্য",
    price: null,
    unit: "হালি",
    image: "images/fresh.svg",
    description: "ডিম। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },

  // ---- দুগ্ধ ও বেকারি ----
  {
    id: 7,
    name: "দুধ",
    category: "দুগ্ধ ও বেকারি",
    price: null,
    unit: "লিটার",
    image: "images/dairy.svg",
    description: "দুধ। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
    featured: true,
  },
  {
    id: 8,
    name: "দই",
    category: "দুগ্ধ ও বেকারি",
    price: null,
    unit: "পিস",
    image: "images/dairy.svg",
    description: "দই। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },
  {
    id: 9,
    name: "পাউরুটি",
    category: "দুগ্ধ ও বেকারি",
    price: null,
    unit: "প্যাকেট",
    image: "images/dairy.svg",
    description: "পাউরুটি। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },

  // ---- শুকনো খাবার ও পানীয় ----
  {
    id: 10,
    name: "বিস্কুট",
    category: "শুকনো খাবার ও পানীয়",
    price: null,
    unit: "প্যাকেট",
    image: "images/snacks.svg",
    description: "বিস্কুট। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },
  {
    id: 11,
    name: "নুডলস",
    category: "শুকনো খাবার ও পানীয়",
    price: null,
    unit: "প্যাকেট",
    image: "images/snacks.svg",
    description: "নুডলস। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
    featured: true,
  },
  {
    id: 12,
    name: "চা",
    category: "শুকনো খাবার ও পানীয়",
    price: null,
    unit: "প্যাকেট",
    image: "images/snacks.svg",
    description: "চা পাতা। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },

  // ---- ঘরোয়া পণ্য ----
  {
    id: 13,
    name: "সাবান",
    category: "ঘরোয়া পণ্য",
    price: null,
    unit: "পিস",
    image: "images/household.svg",
    description: "সাবান। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },
  {
    id: 14,
    name: "ডিটারজেন্ট",
    category: "ঘরোয়া পণ্য",
    price: null,
    unit: "প্যাকেট",
    image: "images/household.svg",
    description: "কাপড় ধোয়ার ডিটারজেন্ট। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },
  {
    id: 15,
    name: "টিস্যু",
    category: "ঘরোয়া পণ্য",
    price: null,
    unit: "প্যাকেট",
    image: "images/household.svg",
    description: "টিস্যু। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },

  // ---- ব্যক্তিগত যত্ন ও শিশু পণ্য ----
  {
    id: 16,
    name: "শ্যাম্পু",
    category: "ব্যক্তিগত যত্ন ও শিশু পণ্য",
    price: null,
    unit: "পিস",
    image: "images/personal-care.svg",
    description: "শ্যাম্পু। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
    featured: true,
  },
  {
    id: 17,
    name: "টুথপেস্ট",
    category: "ব্যক্তিগত যত্ন ও শিশু পণ্য",
    price: null,
    unit: "পিস",
    image: "images/personal-care.svg",
    description: "টুথপেস্ট। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },
  {
    id: 18,
    name: "ডায়াপার",
    category: "ব্যক্তিগত যত্ন ও শিশু পণ্য",
    price: null,
    unit: "প্যাকেট",
    image: "images/personal-care.svg",
    description: "শিশুদের ডায়াপার। আসল পণ্যের নাম ও বিবরণ এখানে বসান।",
  },
];
