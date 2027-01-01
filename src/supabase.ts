// ============================================================
// BazarBondhu — Supabase connect ও সব database কাজ
// config.ts-এ supabaseUrl/supabaseAnonKey খালি থাকলে client
// null থাকে এবং সাইট আগের মতো static পণ্য দিয়ে চলে।
// ============================================================
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { isSupabaseConfigured, siteConfig } from "./config";
import {
  categories as staticCategories,
  products as staticProducts,
  type Category,
  type Product,
} from "./products";

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(siteConfig.supabaseUrl, siteConfig.supabaseAnonKey)
  : null;

export const isConfigured = supabase !== null;

// ---------- Types ----------
export type Role = "customer" | "admin";
export type PaymentMethod = "bkash" | "nagad" | "cod";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "delivered"
  | "cancelled";
export type PaymentStatus =
  | "unpaid"
  | "pending_verification"
  | "paid"
  | "failed"
  | "refunded";

export interface Profile {
  id: string;
  name: string | null;
  phone: string | null;
  address: string | null;
  role: Role;
}

export interface ShopSettings {
  shop_name: string;
  whatsapp_number: string;
  bkash_number: string;
  nagad_number: string;
  delivery_charge: number;
}

export interface OrderItem {
  id: number;
  product_id: number | null;
  product_name: string;
  unit: string | null;
  unit_price: number | null;
  quantity: number;
  line_total: number | null;
}

export interface Payment {
  id: number;
  order_id: string;
  method: PaymentMethod;
  sender_number: string | null;
  trx_id: string | null;
  amount: number | null;
  status: "submitted" | "verified" | "rejected";
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_no: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  note: string | null;
  subtotal: number;
  delivery_charge: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  status: OrderStatus;
  created_at: string;
  order_items?: OrderItem[];
  payments?: Payment[];
}

export interface PlacedOrder {
  id: string;
  order_no: string;
  subtotal: number;
  delivery_charge: number;
  total: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
}

// ---------- Bengali labels ----------
export const orderStatusLabel: Record<OrderStatus, string> = {
  pending: "নতুন অর্ডার (অপেক্ষমাণ)",
  confirmed: "নিশ্চিত করা হয়েছে",
  in_progress: "প্রস্তুত হচ্ছে",
  delivered: "ডেলিভারি সম্পন্ন",
  cancelled: "বাতিল",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  unpaid: "টাকা বাকি",
  pending_verification: "পেমেন্ট যাচাই চলছে",
  paid: "পরিশোধিত",
  failed: "পেমেন্ট হয়নি",
  refunded: "টাকা ফেরত দেওয়া হয়েছে",
};

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  bkash: "বিকাশ",
  nagad: "নগদ",
  cod: "ক্যাশ অন ডেলিভারি",
};

const num = (v: unknown): number =>
  v === null || v === undefined ? 0 : Number(v);

/** WhatsApp নম্বর ঠিক format-এ আছে কিনা (8801 দিয়ে শুরু, ১৩ সংখ্যা) */
export const isValidWhatsapp = (v: string | null | undefined): v is string =>
  typeof v === "string" && /^8801\d{9}$/.test(v.trim());

const safeDelivery = (v: string | undefined): number => {
  const t = (v ?? "").trim();
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.max(0, Number(t)) : 0;
};

// ---------- Catalog (DB, না হলে static fallback) ----------
export interface Catalog {
  categories: Category[];
  products: Product[];
  settings: ShopSettings | null;
  fromDb: boolean;
  /** catalog কোথা থেকে এসেছে — static হলে admin edit বন্ধ রাখতে হবে */
  source: "db" | "static";
}

export async function fetchCatalog(): Promise<Catalog> {
  const fallback: Catalog = {
    categories: staticCategories,
    products: staticProducts,
    settings: null,
    fromDb: false,
    source: "static",
  };
  if (!supabase) return fallback;
  try {
    const [catRes, prodRes, setRes] = await Promise.all([
      supabase.from("categories").select("*").order("sort_order"),
      supabase.from("products").select("*").order("sort_order"),
      supabase.from("settings").select("*"),
    ]);
    if (catRes.error || prodRes.error) return fallback;
    const cats: Category[] = (catRes.data ?? []).map((c) => ({
      id: Number(c.id),
      name: c.name,
      en: c.name_en ?? "",
      image: c.image_url ?? "",
      sortOrder: Number(c.sort_order ?? 0),
    }));
    const catName = new Map(cats.map((c) => [c.id, c.name]));
    const prods: Product[] = (prodRes.data ?? []).map((p) => ({
      id: Number(p.id),
      name: p.name,
      category: catName.get(Number(p.category_id)) ?? "অন্যান্য",
      categoryId: p.category_id === null ? null : Number(p.category_id),
      price: p.price === null ? null : Number(p.price),
      unit: p.unit ?? "কেজি",
      image: p.image_url ?? "",
      description: p.description ?? "",
      featured: Boolean(p.featured),
      inStock: p.in_stock !== false,
      sortOrder: Number(p.sort_order ?? 0),
    }));
    if (cats.length === 0 || prods.length === 0) return fallback;
    let settings: ShopSettings | null = null;
    if (!setRes.error && setRes.data) {
      const map = new Map(setRes.data.map((r) => [r.key, r.value ?? ""]));
      settings = {
        shop_name: map.get("shop_name") ?? siteConfig.shopName,
        whatsapp_number: isValidWhatsapp(map.get("whatsapp_number"))
          ? map.get("whatsapp_number")!.trim()
          : siteConfig.whatsappNumber,
        bkash_number: (map.get("bkash_number") ?? "").trim(),
        nagad_number: (map.get("nagad_number") ?? "").trim(),
        delivery_charge: safeDelivery(map.get("delivery_charge")),
      };
    }
    return { categories: cats, products: prods, settings, fromDb: true, source: "db" };
  } catch {
    return fallback;
  }
}

// ---------- Auth ----------
export async function signUp(
  email: string,
  password: string,
  name: string,
  phone: string,
) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, phone } },
  });
  if (error) throw error;
  return data;
}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut();
}

export async function resetPassword(email: string) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname,
  });
  if (error) throw error;
}

/** Recovery লিংক থেকে এসে নতুন password বসানো */
export async function updatePassword(newPassword: string) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return data as Profile;
}

export interface AuthState {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  /** Password reset লিংক থেকে এসেছেন — নতুন password বসাতে হবে */
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
}

/** Login অবস্থা শোনে; profileসহ দেয় */
export function useAuth(): AuthState {
  const [state, setState] = useState<{
    user: User | null;
    profile: Profile | null;
    loading: boolean;
    passwordRecovery: boolean;
  }>({
    user: null,
    profile: null,
    loading: isConfigured,
    passwordRecovery:
      typeof window !== "undefined" &&
      /type=recovery/.test(window.location.hash + window.location.search),
  });

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    let seq = 0;
    const apply = async (user: User | null) => {
      const mySeq = ++seq;
      const profile = user ? await getProfile(user.id) : null;
      // মাঝখানে logout/session বদলে গেলে পুরনো ফল বসানো যাবে না
      if (alive && mySeq === seq) {
        setState((prev) => ({ ...prev, user, profile, loading: false }));
      }
    };
    supabase.auth.getSession().then(({ data }) => {
      if (alive) void apply(data.session?.user ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setState((prev) => ({ ...prev, passwordRecovery: true }));
      }
      void apply(session?.user ?? null);
    });
    return () => {
      alive = false;
      seq++;
      sub.subscription.unsubscribe();
    };
  }, []);

  return {
    ...state,
    clearPasswordRecovery: () =>
      setState((prev) => ({ ...prev, passwordRecovery: false })),
  };
}

// ---------- Order / Payment (customer) ----------
export async function createOrder(input: {
  name: string;
  phone: string;
  address: string;
  note: string;
  paymentMethod: PaymentMethod;
  items: { product_id: number; quantity: number }[];
}): Promise<PlacedOrder> {
  if (!supabase) throw new Error("অনলাইন অর্ডার সিস্টেম এখনো চালু হয়নি।");
  const { data, error } = await supabase.rpc("create_order", {
    p_name: input.name,
    p_phone: input.phone,
    p_address: input.address,
    p_note: input.note || null,
    p_payment_method: input.paymentMethod,
    p_items: input.items,
  });
  if (error) throw error;
  const d = data as PlacedOrder;
  return {
    ...d,
    subtotal: num(d.subtotal),
    delivery_charge: num(d.delivery_charge),
    total: num(d.total),
  };
}

export async function submitPayment(input: {
  orderId: string;
  method: PaymentMethod;
  senderNumber: string;
  trxId: string;
}) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const trxId = input.trxId.replace(/\s+/g, "").toUpperCase();
  const senderNumber = input.senderNumber.trim();
  if (!senderNumber) throw new Error("যে নম্বর থেকে টাকা পাঠিয়েছেন সেটা দিন।");
  if (!trxId) throw new Error("Transaction ID (TrxID) দিন।");
  const { data, error } = await supabase.rpc("submit_payment", {
    p_order_id: input.orderId,
    p_method: input.method,
    p_sender_number: senderNumber,
    p_trx_id: trxId,
  });
  if (error) throw error;
  return data as { ok: boolean; order_no: string };
}

const orderSelect = "*, order_items(*), payments(*)";

export async function myOrders(userId: string): Promise<Order[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("orders")
    .select(orderSelect)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Order[];
}

// ---------- Admin ----------
export async function adminOrders(): Promise<Order[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("orders")
    .select(orderSelect)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as Order[];
}

export async function updateOrderStatus(id: string, status: OrderStatus) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const { error } = await supabase
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/** Payment verify/reject: RPC দিয়ে payments + orders একসঙ্গে (atomic) */
export async function reviewPayment(payment: Payment, approve: boolean) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const { error } = await supabase.rpc("review_payment", {
    p_payment_id: payment.id,
    p_decision: approve ? "verified" : "rejected",
  });
  if (error) throw error;
}

export interface ProductInput {
  name: string;
  category_id: number | null;
  price: number | null;
  unit: string;
  image_url: string;
  description: string;
  in_stock: boolean;
  featured: boolean;
  sort_order: number;
}

export async function saveProduct(id: number | null, input: ProductInput) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  if (!input.name.trim()) throw new Error("পণ্যের নাম দিন।");
  if (input.price !== null && (!Number.isFinite(input.price) || input.price < 0))
    throw new Error("দাম ০ বা তার বেশি হতে হবে।");
  if (!Number.isFinite(input.sort_order))
    throw new Error("ক্রম সংখ্যায় লিখুন।");
  const row = { ...input, updated_at: new Date().toISOString() };
  const { error } =
    id === null
      ? await supabase.from("products").insert(row)
      : await supabase.from("products").update(row).eq("id", id);
  if (error) throw error;
}

export async function deleteProduct(id: number) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

export interface CategoryInput {
  name: string;
  name_en: string;
  image_url: string;
  sort_order: number;
}

export async function saveCategory(id: number | null, input: CategoryInput) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  if (!input.name.trim()) throw new Error("ক্যাটাগরির নাম দিন।");
  if (!Number.isFinite(input.sort_order))
    throw new Error("ক্রম সংখ্যায় লিখুন।");
  const { error } =
    id === null
      ? await supabase.from("categories").insert(input)
      : await supabase.from("categories").update(input).eq("id", id);
  if (error) throw error;
}

export async function deleteCategory(id: number) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw error;
}

export async function updateSettings(values: Record<string, string>) {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  if ("delivery_charge" in values) {
    const t = values.delivery_charge.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(t))
      throw new Error("ডেলিভারি চার্জ ০ বা তার বেশি সংখ্যায় লিখুন।");
  }
  for (const key of ["bkash_number", "nagad_number"] as const) {
    const t = values[key]?.trim();
    if (t && !/^01[3-9]\d{8}$/.test(t.replace(/[\s-]/g, "")))
      throw new Error("বিকাশ/নগদ নম্বর 01 দিয়ে শুরু ১১ সংখ্যার হতে হবে।");
  }
  if (values.whatsapp_number?.trim() && !isValidWhatsapp(values.whatsapp_number))
    throw new Error("WhatsApp নম্বর 8801 দিয়ে শুরু ১৩ সংখ্যার হতে হবে।");
  const rows = Object.entries(values).map(([key, value]) => ({
    key,
    value,
    updated_at: new Date().toISOString(),
  }));
  const { error } = await supabase
    .from("settings")
    .upsert(rows, { onConflict: "key" });
  if (error) throw error;
}

/** পণ্যের ছবি upload করে public URL দেয় */
export async function uploadProductImage(file: File): Promise<string> {
  if (!supabase) throw new Error("সিস্টেম এখনো চালু হয়নি।");
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage
    .from("product-images")
    .upload(path, file, { upsert: false });
  if (error) throw error;
  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}
