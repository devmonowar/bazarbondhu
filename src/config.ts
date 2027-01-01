// ============================================================
// BazarBondhu — দোকানের মূল তথ্য
// শুধু এই ফাইলেই নিচের তথ্যগুলো বদলাতে হবে।
// ============================================================

export const siteConfig = {
  shopName: "BazarBondhu",
  tagline: "আপনার বাজারের সঙ্গী",

  // WhatsApp নম্বর দেশের কোডসহ, + বা স্পেস ছাড়া লিখুন।
  // উদাহরণ: "8801963252787"-এর জায়গায় আসল নম্বর বসান।
  whatsappNumber: "8801963252787",

  // Facebook Page-এর Messenger লিংক বসান।
  // উদাহরণ: "https://m.me/your-page-username"
  messengerUrl: "https://m.me/YOUR_PAGE_USERNAME",

  // Supabase project-এর তথ্য (Dashboard → Settings → API থেকে)।
  // খালি থাকলে সাইট আগের মতো static পণ্য দিয়ে চলবে।
  // anon key browser-এ রাখা নিরাপদ; service_role key কখনো এখানে নয়।
  supabaseUrl: "",
  supabaseAnonKey: "",
};

/** WhatsApp নম্বর এখনো placeholder কিনা যাচাই করে */
export const isWhatsappConfigured = /^8801\d{9}$/.test(
  siteConfig.whatsappNumber,
);

/** Messenger লিংক এখনো placeholder কিনা যাচাই করে */
export const isMessengerConfigured =
  !siteConfig.messengerUrl.includes("YOUR_PAGE_USERNAME");

/** Supabase connect করা হয়েছে কিনা */
export const isSupabaseConfigured =
  siteConfig.supabaseUrl.trim() !== "" &&
  siteConfig.supabaseAnonKey.trim() !== "";
