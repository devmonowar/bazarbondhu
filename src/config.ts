// ============================================================
// BazarBondhu — দোকানের মূল তথ্য
// শুধু এই ফাইলেই নিচের তথ্যগুলো বদলাতে হবে।
// ============================================================

export const siteConfig = {
  shopName: "BazarBondhu",
  tagline: "আপনার বাজারের সঙ্গী",

  // WhatsApp নম্বর দেশের কোডসহ, + বা স্পেস ছাড়া লিখুন।
  // উদাহরণ: "8801XXXXXXXXX"-এর জায়গায় আসল নম্বর বসান।
  whatsappNumber: "8801XXXXXXXXX",

  // Facebook Page-এর Messenger লিংক বসান।
  // উদাহরণ: "https://m.me/your-page-username"
  messengerUrl: "https://m.me/YOUR_PAGE_USERNAME",
};

/** WhatsApp নম্বর এখনো placeholder কিনা যাচাই করে */
export const isWhatsappConfigured = /^8801\d{9}$/.test(
  siteConfig.whatsappNumber,
);

/** Messenger লিংক এখনো placeholder কিনা যাচাই করে */
export const isMessengerConfigured =
  !siteConfig.messengerUrl.includes("YOUR_PAGE_USERNAME");
