import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, LogOut, Pencil, Plus, Trash2 } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import AuthForm from "./AuthForm";
import type { Category, Product } from "./products";
import {
  adminOrders,
  deleteCategory,
  deleteProduct,
  fetchCatalog,
  isConfigured,
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  reviewPayment,
  saveCategory,
  saveProduct,
  signOut,
  updateOrderStatus,
  updateSettings,
  uploadProductImage,
  type Order,
  type OrderStatus,
  type Profile,
  type ShopSettings,
} from "./supabase";

const taka = (n: number) => `৳${Number(n).toLocaleString("bn-BD")}`;
const STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "in_progress",
  "delivered",
  "cancelled",
];
type Tab = "orders" | "products" | "categories" | "settings";

export default function Admin({
  user,
  profile,
  loading,
}: {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
}) {
  const [tab, setTab] = useState<Tab>("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [prods, setProds] = useState<Product[]>([]);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [catalogSource, setCatalogSource] = useState<"db" | "static">("static");
  const [actionBusy, setActionBusy] = useState(false);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [openOrder, setOpenOrder] = useState<string | null>(null);

  const isAdmin = profile?.role === "admin";

  const reload = useCallback(async () => {
    if (!isAdmin) return;
    setBusy(true);
    setError("");
    try {
      const [o, catalog] = await Promise.all([adminOrders(), fetchCatalog()]);
      setOrders(o);
      setCats(catalog.categories);
      setProds(catalog.products);
      setSettings(catalog.settings);
      setCatalogSource(catalog.source);
      setOrdersLoaded(true);
    } catch {
      setError("তথ্য আনা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setBusy(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    return {
      todayOrders: orders.filter(
        (o) => new Date(o.created_at).toDateString() === today,
      ).length,
      totalSales: orders
        .filter((o) => o.payment_status === "paid" && o.status === "delivered")
        .reduce((s, o) => s + Number(o.total), 0),
      pending: orders.filter((o) => o.status === "pending").length,
      pendingPayments: orders.filter(
        (o) => o.payment_status === "pending_verification",
      ).length,
    };
  }, [orders]);

  const act = async (fn: () => Promise<void>, okMsg: string): Promise<boolean> => {
    if (actionBusy) return false;
    setActionBusy(true);
    setError("");
    setInfo("");
    try {
      await fn();
      setInfo(okMsg);
      await reload();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        /duplicate|unique/i.test(msg)
          ? "এই নাম/TrxID আগেই আছে।"
          : msg && /[\u0980-\u09FF]/.test(msg)
            ? msg
            : "কাজটি করা যায়নি। আবার চেষ্টা করুন।",
      );
      return false;
    } finally {
      setActionBusy(false);
    }
  };
  const readOnlyCatalog = catalogSource !== "db";

  if (!isConfigured) {
    return (
      <main className="page-wrap">
        <a href="#home" className="back-link">
          <ArrowLeft size={18} /> দোকানে ফিরুন
        </a>
        <h1 className="page-title">Admin Dashboard</h1>
        <p className="setup-note">
          অনলাইন অর্ডার সিস্টেম এখনো চালু হয়নি। আগে Supabase project বানিয়ে
          schema.sql চালান, তারপর src/config.ts-এ supabaseUrl ও
          supabaseAnonKey বসান। তখনই এই dashboard কাজ করবে।
        </p>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="page-wrap">
        <p className="page-note">অপেক্ষা করুন...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="page-wrap">
        <a href="#home" className="back-link">
          <ArrowLeft size={18} /> দোকানে ফিরুন
        </a>
        <h1 className="page-title">Admin Login</h1>
        <div className="auth-box">
          <AuthForm />
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="page-wrap">
        <a href="#home" className="back-link">
          <ArrowLeft size={18} /> দোকানে ফিরুন
        </a>
        <h1 className="page-title">Admin Dashboard</h1>
        <p className="setup-note">
          এই account ({user.email}) admin নয়, তাই dashboard দেখা যাবে না।
          Admin হতে হলে Supabase SQL Editor-এ schema.sql-এর শেষে দেওয়া
          update query-টি চালাতে হবে।
        </p>
        <button className="secondary-action" onClick={() => void signOut()}>
          <LogOut size={17} /> Logout
        </button>
      </main>
    );
  }

  const shownOrders =
    statusFilter === "all"
      ? orders
      : orders.filter((o) => o.status === statusFilter);

  return (
    <main className="page-wrap admin-wrap">
      <a href="#home" className="back-link">
        <ArrowLeft size={18} /> দোকানে ফিরুন
      </a>
      <div className="admin-head">
        <h1 className="page-title">Admin Dashboard</h1>
        <button className="secondary-action" onClick={() => void signOut()}>
          <LogOut size={17} /> Logout
        </button>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>আজকের অর্ডার</span>
          <strong>{stats.todayOrders}</strong>
        </div>
        <div className="stat-card">
          <span>মোট বিক্রি (পরিশোধিত ও ডেলিভারি সম্পন্ন)</span>
          <strong>{taka(stats.totalSales)}</strong>
        </div>
        <div className="stat-card">
          <span>নতুন অর্ডার অপেক্ষমাণ</span>
          <strong>{stats.pending}</strong>
        </div>
        <div className="stat-card">
          <span>পেমেন্ট যাচাই বাকি</span>
          <strong>{stats.pendingPayments}</strong>
        </div>
      </div>

      <div className="admin-tabs">
        {(
          [
            ["orders", "অর্ডার"],
            ["products", "পণ্য"],
            ["categories", "ক্যাটাগরি"],
            ["settings", "সেটিংস"],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            className={tab === key ? "active" : ""}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {busy && <p className="page-note">তথ্য আনা হচ্ছে...</p>}
      {error && <p className="form-error">{error}</p>}
      {info && <p className="form-info">{info}</p>}
      {readOnlyCatalog && ordersLoaded && (
        <p className="setup-note">
          সতর্কতা: database থেকে পণ্য আনা যায়নি, তাই নিচে পুরনো (static)
          তালিকা দেখাচ্ছে। ভুল তথ্য বদলে ফেলা ঠেকাতে পণ্য/ক্যাটাগরি
          যোগ-বদল-মোছা বন্ধ রাখা হয়েছে। Database ঠিক হলে page আবার খুলুন।
        </p>
      )}

      {tab === "orders" && (
        <section>
          <div className="filter-tabs">
            <button
              className={statusFilter === "all" ? "active" : ""}
              onClick={() => setStatusFilter("all")}
            >
              সব অর্ডার
            </button>
            {STATUSES.map((s) => (
              <button
                key={s}
                className={statusFilter === s ? "active" : ""}
                onClick={() => setStatusFilter(s)}
              >
                {orderStatusLabel[s]}
              </button>
            ))}
          </div>

          {error && orders.length === 0 && !busy && (
            <button className="secondary-action" onClick={() => void reload()}>
              আবার চেষ্টা করুন
            </button>
          )}
          {shownOrders.length === 0 && !busy && !error && ordersLoaded && (
            <p className="page-note">এই অবস্থায় কোনো অর্ডার নেই।</p>
          )}

          <div className="order-list">
            {shownOrders.map((o) => (
              <article className="order-card" key={o.id}>
                <button
                  className="order-toggle"
                  onClick={() => setOpenOrder(openOrder === o.id ? null : o.id)}
                >
                  <span>
                    <strong>{o.order_no}</strong> — {o.customer_name} (
                    {o.customer_phone})
                  </span>
                  <span>
                    {taka(o.total)} · {orderStatusLabel[o.status]} ·{" "}
                    {paymentStatusLabel[o.payment_status]}
                  </span>
                </button>

                {openOrder === o.id && (
                  <div className="order-detail">
                    <p>
                      <strong>ঠিকানা:</strong> {o.customer_address}
                    </p>
                    {o.note && (
                      <p>
                        <strong>নোট:</strong> {o.note}
                      </p>
                    )}
                    <p>
                      <strong>সময়:</strong>{" "}
                      {new Date(o.created_at).toLocaleString("bn-BD")}
                    </p>
                    <ul className="order-items">
                      {(o.order_items ?? []).map((it) => (
                        <li key={it.id}>
                          {it.product_name} — {it.quantity} {it.unit ?? ""}
                          {it.unit_price !== null
                            ? ` × ${taka(it.unit_price)} = ${taka(it.line_total ?? 0)}`
                            : " (দাম বসানো নেই)"}
                        </li>
                      ))}
                    </ul>
                    <p>
                      Subtotal {taka(o.subtotal)} + ডেলিভারি{" "}
                      {taka(o.delivery_charge)} ={" "}
                      <strong>{taka(o.total)}</strong>
                    </p>
                    <p>
                      পেমেন্ট: {paymentMethodLabel[o.payment_method]} —{" "}
                      {paymentStatusLabel[o.payment_status]}
                    </p>

                    {(o.payments ?? []).map((pay) => (
                      <div className="payment-row" key={pay.id}>
                        <span>
                          {paymentMethodLabel[pay.method]} · TrxID:{" "}
                          <strong>{pay.trx_id || "—"}</strong> · পাঠানো নম্বর:{" "}
                          {pay.sender_number || "—"} ·{" "}
                          {pay.amount !== null ? taka(pay.amount) : ""} · অবস্থা:{" "}
                          {pay.status === "submitted"
                            ? "যাচাই বাকি"
                            : pay.status === "verified"
                              ? "যাচাই হয়েছে"
                              : "বাতিল করা হয়েছে"}
                        </span>
                        {pay.status === "submitted" && (
                          <span className="row-actions">
                            <button
                              className="approve-btn"
                              disabled={actionBusy}
                              onClick={() =>
                                void act(
                                  () => reviewPayment(pay, true),
                                  "পেমেন্ট যাচাই সম্পন্ন, অর্ডার পরিশোধিত।",
                                )
                              }
                            >
                              টাকা পেয়েছি — Approve
                            </button>
                            <button
                              className="reject-btn"
                              disabled={actionBusy}
                              onClick={() =>
                                void act(
                                  () => reviewPayment(pay, false),
                                  "পেমেন্ট বাতিল করা হয়েছে।",
                                )
                              }
                            >
                              Reject
                            </button>
                          </span>
                        )}
                      </div>
                    ))}

                    <div className="status-actions">
                      <span>অর্ডারের অবস্থা বদলান:</span>
                      {STATUSES.filter((s) => s !== o.status).map((s) => (
                        <button
                          key={s}
                          disabled={actionBusy}
                          onClick={() =>
                            void act(
                              () => updateOrderStatus(o.id, s),
                              `অর্ডার ${o.order_no} এখন: ${orderStatusLabel[s]}`,
                            )
                          }
                        >
                          {orderStatusLabel[s]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === "products" && (
        <ProductAdmin
          products={prods}
          categories={cats}
          act={act}
          readOnly={readOnlyCatalog}
          busy={actionBusy}
        />
      )}
      {tab === "categories" && (
        <CategoryAdmin
          categories={cats}
          act={act}
          readOnly={readOnlyCatalog}
          busy={actionBusy}
        />
      )}
      {tab === "settings" &&
        (settings ? (
          <SettingsAdmin settings={settings} act={act} busy={actionBusy} />
        ) : (
          !busy && (
            <section>
              <p className="setup-note">
                সেটিংস আনা যায়নি। Database connect ঠিক আছে কিনা দেখে আবার
                চেষ্টা করুন।
              </p>
              <button className="secondary-action" onClick={() => void reload()}>
                আবার চেষ্টা করুন
              </button>
            </section>
          )
        ))}
    </main>
  );
}

type Act = (fn: () => Promise<void>, okMsg: string) => Promise<boolean>;

function ProductAdmin({
  products,
  categories,
  act,
  readOnly,
  busy,
}: {
  products: Product[];
  categories: Category[];
  act: Act;
  readOnly: boolean;
  busy: boolean;
}) {
  const empty = {
    name: "",
    category_id: categories[0]?.id ?? null,
    price: "",
    unit: "কেজি",
    image_url: "",
    description: "",
    in_stock: true,
    featured: false,
    sort_order: "0",
  };
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [formError, setFormError] = useState("");

  const startEdit = (p: Product) => {
    setEditId(p.id);
    setForm({
      name: p.name,
      category_id: p.categoryId ?? null,
      price: p.price === null ? "" : String(p.price),
      unit: p.unit,
      image_url: p.image,
      description: p.description,
      in_stock: p.inStock !== false,
      featured: Boolean(p.featured),
      sort_order: String(p.sortOrder ?? 0),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const priceNum = form.price.trim() === "" ? null : Number(form.price);
    if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum < 0)) {
      setFormError("দাম ০ বা তার বেশি সংখ্যায় লিখুন।");
      return;
    }
    if (!Number.isFinite(Number(form.sort_order))) {
      setFormError("ক্রম সংখ্যায় লিখুন।");
      return;
    }
    const ok = await act(
      () =>
        saveProduct(editId, {
          name: form.name.trim(),
          category_id: form.category_id,
          price: form.price.trim() === "" ? null : Number(form.price),
          unit: form.unit.trim() || "কেজি",
          image_url: form.image_url.trim(),
          description: form.description.trim(),
          in_stock: form.in_stock,
          featured: form.featured,
          sort_order: Number(form.sort_order) || 0,
        }),
      editId === null ? "নতুন পণ্য যোগ হয়েছে।" : "পণ্য বদলানো হয়েছে।",
    );
    if (ok) {
      setEditId(null);
      setForm(empty);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const url = await uploadProductImage(file);
      setForm((f) => ({ ...f, image_url: url }));
    } catch {
      setUploadError("ছবি upload হয়নি। আবার চেষ্টা করুন।");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section>
      <form className="admin-form" onSubmit={submit}>
        <h2 className="page-subtitle">
          {editId === null ? "নতুন পণ্য যোগ করুন" : "পণ্য বদলান"}
        </h2>
        <label>
          পণ্যের নাম *
          <input value={form.name} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          ক্যাটাগরি
          <select
            value={form.category_id ?? ""}
            onChange={(e) =>
              setForm({ ...form, category_id: e.target.value ? Number(e.target.value) : null })
            }
          >
            <option value="">ক্যাটাগরি নেই</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          দাম (টাকা) — খালি রাখলে “দাম জানতে যোগাযোগ করুন” দেখাবে
          <input value={form.price} inputMode="decimal" onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="যেমন 120" />
        </label>
        <label>
          একক
          <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="কেজি / লিটার / প্যাকেট" />
        </label>
        <label>
          ক্রম (ছোট সংখ্যা আগে দেখাবে)
          <input value={form.sort_order} inputMode="numeric" onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
        </label>
        <label>
          ছবির লিংক (URL)
          <input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://... অথবা images/..." />
        </label>
        <label>
          অথবা ছবি upload করুন
          <input type="file" accept="image/*" onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
        {uploading && <p className="page-note">ছবি upload হচ্ছে...</p>}
        {uploadError && <p className="form-error">{uploadError}</p>}
        <label>
          বিবরণ
          <textarea value={form.description} rows={3} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label className="check-label">
          <input type="checkbox" checked={form.in_stock} onChange={(e) => setForm({ ...form, in_stock: e.target.checked })} />
          Stock আছে
        </label>
        <label className="check-label">
          <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
          বাছাই করা পণ্যে দেখান
        </label>
        {formError && <p className="form-error">{formError}</p>}
        <div className="row-actions">
          <button type="submit" className="checkout-btn" disabled={readOnly || busy}>
            {editId === null ? (
              <>
                <Plus size={17} /> পণ্য যোগ করুন
              </>
            ) : (
              "বদল সংরক্ষণ করুন"
            )}
          </button>
          {editId !== null && (
            <button
              type="button"
              className="secondary-action"
              onClick={() => {
                setEditId(null);
                setForm(empty);
              }}
            >
              বাতিল
            </button>
          )}
        </div>
      </form>

      <h2 className="page-subtitle">সব পণ্য ({products.length})</h2>
      {products.length === 0 && (
        <p className="page-note">কোনো পণ্য নেই। ওপরে থেকে নতুন পণ্য যোগ করুন।</p>
      )}
      <div className="admin-list">
        {products.map((p) => (
          <div className="admin-row" key={p.id}>
            <span>
              <strong>{p.name}</strong> — {p.category} —{" "}
              {p.price === null ? "দাম নেই" : `${taka(p.price)} / ${p.unit}`}
              {p.inStock === false ? " · Stock নেই" : ""}
              {p.featured ? " · বাছাই করা" : ""}
            </span>
            <span className="row-actions">
              <button className="secondary-action" disabled={readOnly || busy} onClick={() => startEdit(p)}>
                <Pencil size={16} /> বদলান
              </button>
              <button
                className="reject-btn"
                disabled={readOnly || busy}
                onClick={() => {
                  if (window.confirm(`"${p.name}" পণ্যটি মুছে ফেলবেন?`)) {
                    void act(() => deleteProduct(p.id), "পণ্য মুছে ফেলা হয়েছে।");
                  }
                }}
              >
                <Trash2 size={16} /> মুছুন
              </button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function CategoryAdmin({
  categories,
  act,
  readOnly,
  busy,
}: {
  categories: Category[];
  act: Act;
  readOnly: boolean;
  busy: boolean;
}) {
  const empty = { name: "", name_en: "", image_url: "", sort_order: "0" };
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState<number | null>(null);

  const [formError, setFormError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!Number.isFinite(Number(form.sort_order))) {
      setFormError("ক্রম সংখ্যায় লিখুন।");
      return;
    }
    const ok = await act(
      () =>
        saveCategory(editId, {
          name: form.name.trim(),
          name_en: form.name_en.trim(),
          image_url: form.image_url.trim(),
          sort_order: Number(form.sort_order) || 0,
        }),
      editId === null ? "নতুন ক্যাটাগরি যোগ হয়েছে।" : "ক্যাটাগরি বদলানো হয়েছে।",
    );
    if (ok) {
      setEditId(null);
      setForm(empty);
    }
  };

  return (
    <section>
      <form className="admin-form" onSubmit={submit}>
        <h2 className="page-subtitle">
          {editId === null ? "নতুন ক্যাটাগরি যোগ করুন" : "ক্যাটাগরি বদলান"}
        </h2>
        <label>
          নাম (বাংলা) *
          <input value={form.name} required onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          নাম (English)
          <input value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} />
        </label>
        <label>
          ছবির লিংক (URL)
          <input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
        </label>
        <label>
          ক্রম (ছোট সংখ্যা আগে)
          <input value={form.sort_order} inputMode="numeric" onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
        </label>
        {formError && <p className="form-error">{formError}</p>}
        <div className="row-actions">
          <button type="submit" className="checkout-btn" disabled={readOnly || busy}>
            {editId === null ? "ক্যাটাগরি যোগ করুন" : "বদল সংরক্ষণ করুন"}
          </button>
          {editId !== null && (
            <button
              type="button"
              className="secondary-action"
              onClick={() => {
                setEditId(null);
                setForm(empty);
              }}
            >
              বাতিল
            </button>
          )}
        </div>
      </form>

      <h2 className="page-subtitle">সব ক্যাটাগরি ({categories.length})</h2>
      {categories.length === 0 && (
        <p className="page-note">কোনো ক্যাটাগরি নেই। ওপরে থেকে নতুন ক্যাটাগরি যোগ করুন।</p>
      )}
      <div className="admin-list">
        {categories.map((c) => (
          <div className="admin-row" key={c.id}>
            <span>
              <strong>{c.name}</strong>
              {c.en ? ` — ${c.en}` : ""}
            </span>
            <span className="row-actions">
              <button
                className="secondary-action"
                disabled={readOnly || busy}
                onClick={() => {
                  setEditId(c.id ?? null);
                  setForm({
                    name: c.name,
                    name_en: c.en,
                    image_url: c.image,
                    sort_order: String(c.sortOrder ?? 0),
                  });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <Pencil size={16} /> বদলান
              </button>
              <button
                className="reject-btn"
                disabled={readOnly || busy}
                onClick={() => {
                  if (
                    c.id !== undefined &&
                    window.confirm(`"${c.name}" ক্যাটাগরি মুছে ফেলবেন? এই ক্যাটাগরির পণ্য থাকবে, শুধু ক্যাটাগরি থাকবে না।`)
                  ) {
                    void act(() => deleteCategory(c.id!), "ক্যাটাগরি মুছে ফেলা হয়েছে।");
                  }
                }}
              >
                <Trash2 size={16} /> মুছুন
              </button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function SettingsAdmin({
  settings,
  act,
  busy,
}: {
  settings: ShopSettings;
  act: Act;
  busy: boolean;
}) {
  const [form, setForm] = useState({
    bkash_number: settings.bkash_number,
    nagad_number: settings.nagad_number,
    delivery_charge: String(settings.delivery_charge),
    whatsapp_number: settings.whatsapp_number,
  });

  const [formError, setFormError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const dc = form.delivery_charge.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(dc)) {
      setFormError("ডেলিভারি চার্জ ০ বা তার বেশি সংখ্যায় লিখুন।");
      return;
    }
    for (const [label, v] of [
      ["বিকাশ", form.bkash_number],
      ["নগদ", form.nagad_number],
    ] as const) {
      if (v.trim() && !/^01[3-9]\d{8}$/.test(v.replace(/[\s-]/g, ""))) {
        setFormError(`${label} নম্বর 01 দিয়ে শুরু ১১ সংখ্যার হতে হবে।`);
        return;
      }
    }
    if (form.whatsapp_number.trim() && !/^8801\d{9}$/.test(form.whatsapp_number.trim())) {
      setFormError("WhatsApp নম্বর 8801 দিয়ে শুরু ১৩ সংখ্যার হতে হবে।");
      return;
    }
    await act(() => updateSettings(form), "সেটিংস সংরক্ষণ হয়েছে।");
  };

  return (
    <form className="admin-form" onSubmit={submit}>
      <h2 className="page-subtitle">দোকানের সেটিংস</h2>
      <label>
        বিকাশ নম্বর (customer এই নম্বরে টাকা পাঠাবে)
        <input type="tel" value={form.bkash_number} inputMode="tel" autoComplete="tel" onChange={(e) => setForm({ ...form, bkash_number: e.target.value })} placeholder="01XXXXXXXXX" />
      </label>
      <label>
        নগদ নম্বর (customer এই নম্বরে টাকা পাঠাবে)
        <input type="tel" value={form.nagad_number} inputMode="tel" autoComplete="tel" onChange={(e) => setForm({ ...form, nagad_number: e.target.value })} placeholder="01XXXXXXXXX" />
      </label>
      <label>
        ডেলিভারি চার্জ (টাকা)
        <input value={form.delivery_charge} inputMode="decimal" onChange={(e) => setForm({ ...form, delivery_charge: e.target.value })} />
      </label>
      <label>
        WhatsApp নম্বর (দেশের কোডসহ)
        <input type="tel" value={form.whatsapp_number} inputMode="tel" autoComplete="tel" onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} />
      </label>
      {formError && <p className="form-error">{formError}</p>}
      <button type="submit" className="checkout-btn" disabled={busy}>
        সেটিংস সংরক্ষণ করুন
      </button>
    </form>
  );
}
