import { useEffect, useState } from "react";
import { ArrowLeft, LogOut, Package } from "lucide-react";
import AuthForm from "./AuthForm";
import {
  fetchCatalog,
  isConfigured,
  myOrders,
  submitPayment,
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  signOut,
  type Order,
  type Profile,
} from "./supabase";
import type { User } from "@supabase/supabase-js";

const taka = (n: number) => `৳${Number(n).toLocaleString("bn-BD")}`;

export default function Account({
  user,
  profile,
  loading,
}: {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [payNumbers, setPayNumbers] = useState({ bkash: "", nagad: "" });

  const loadOrders = () => {
    if (!user) return;
    setBusy(true);
    setError("");
    myOrders(user.id)
      .then((o) => {
        setOrders(o);
        setLoaded(true);
      })
      .catch(() => setError("অর্ডারগুলো আনা যায়নি। আবার চেষ্টা করুন।"))
      .finally(() => setBusy(false));
  };

  useEffect(loadOrders, [user]);

  useEffect(() => {
    fetchCatalog().then((c) => {
      if (c.settings)
        setPayNumbers({
          bkash: c.settings.bkash_number,
          nagad: c.settings.nagad_number,
        });
    });
  }, []);

  return (
    <main className="page-wrap">
      <a href="#home" className="back-link">
        <ArrowLeft size={18} /> দোকানে ফিরুন
      </a>
      <h1 className="page-title">আমার account</h1>

      {!isConfigured ? (
        <p className="setup-note">
          অনলাইন অর্ডার ও login সিস্টেম এখনো চালু হয়নি। Supabase connect
          হলেই এখানে আপনার অর্ডার দেখা যাবে।
        </p>
      ) : loading ? (
        <p className="page-note">অপেক্ষা করুন...</p>
      ) : !user ? (
        <div className="auth-box">
          <p className="page-note">আপনার অর্ডার দেখতে login করুন।</p>
          <AuthForm />
        </div>
      ) : (
        <>
          <section className="account-info">
            <p>
              <strong>নাম:</strong> {profile?.name || "—"}
            </p>
            <p>
              <strong>Email:</strong> {user.email}
            </p>
            <p>
              <strong>মোবাইল:</strong> {profile?.phone || "—"}
            </p>
            {profile?.role === "admin" && (
              <p>
                <a href="#admin" className="back-link">
                  Admin Dashboard-এ যান
                </a>
              </p>
            )}
            <button className="secondary-action" onClick={() => void signOut()}>
              <LogOut size={17} /> Logout
            </button>
          </section>

          <h2 className="page-subtitle">
            <Package size={22} /> আমার অর্ডার
          </h2>
          {busy && <p className="page-note">অর্ডার আনা হচ্ছে...</p>}
          {error && (
            <>
              <p className="form-error">{error}</p>
              <button className="secondary-action" onClick={loadOrders}>
                আবার চেষ্টা করুন
              </button>
            </>
          )}
          {!busy && !error && loaded && orders.length === 0 && (
            <p className="page-note">এখনো কোনো অর্ডার করেননি।</p>
          )}

          <div className="order-list">
            {orders.map((o) => (
              <article className="order-card" key={o.id}>
                <div className="order-head">
                  <strong>অর্ডার {o.order_no}</strong>
                  <span>
                    {new Date(o.created_at).toLocaleString("bn-BD", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
                <p>
                  অবস্থা: <strong>{orderStatusLabel[o.status]}</strong>
                </p>
                <p>
                  পেমেন্ট: {paymentMethodLabel[o.payment_method]} —{" "}
                  <strong>{paymentStatusLabel[o.payment_status]}</strong>
                </p>
                <ul className="order-items">
                  {(o.order_items ?? []).map((it) => (
                    <li key={it.id}>
                      {it.product_name} — {it.quantity} {it.unit ?? ""}
                      {it.line_total !== null && it.line_total !== undefined
                        ? ` = ${taka(it.line_total)}`
                        : ""}
                    </li>
                  ))}
                </ul>
                <p className="order-total">
                  মোট: <strong>{taka(o.total)}</strong>
                  {Number(o.delivery_charge) > 0 &&
                    ` (ডেলিভারি চার্জ ${taka(o.delivery_charge)}সহ)`}
                </p>
                {o.payment_method !== "cod" &&
                  (o.payment_status === "unpaid" ||
                    o.payment_status === "failed") && (
                    <TrxLaterForm
                      order={o}
                      payNumber={
                        o.payment_method === "bkash"
                          ? payNumbers.bkash
                          : payNumbers.nagad
                      }
                      onDone={loadOrders}
                    />
                  )}
              </article>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

/** অর্ডারের পর পরে TrxID জমা দেওয়ার ফর্ম */
function TrxLaterForm({
  order,
  payNumber,
  onDone,
}: {
  order: Order;
  payNumber: string;
  onDone: () => void;
}) {
  const [sender, setSender] = useState("");
  const [trxId, setTrxId] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!sender.trim() || !trxId.trim()) {
      setError("যে নম্বর থেকে টাকা পাঠিয়েছেন ও TrxID — দুটোই দিন।");
      return;
    }
    setBusy(true);
    try {
      await submitPayment({
        orderId: order.id,
        method: order.payment_method,
        senderNumber: sender.trim(),
        trxId: trxId.trim(),
      });
      setInfo("TrxID জমা হয়েছে। আমরা যাচাই করে জানাব।");
      onDone();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        /duplicate|unique/i.test(msg)
          ? "এই TrxID আগেই ব্যবহার হয়েছে। ঠিক TrxID দিন।"
          : msg && /[\u0980-\u09FF]/.test(msg)
            ? msg
            : "TrxID জমা দেওয়া যায়নি। আবার চেষ্টা করুন।",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="trx-form trx-later" onSubmit={submit}>
      <p>
        {paymentMethodLabel[order.payment_method]}-এ{" "}
        <strong>{taka(order.total)}</strong> পাঠিয়ে TrxID জমা দিন
        {payNumber ? (
          <>
            {" "}
            এই নম্বরে: <strong>{payNumber}</strong>
          </>
        ) : (
          "। টাকা পাঠানোর নম্বর জানতে আমাদের সঙ্গে যোগাযোগ করুন।"
        )}
      </p>
      <label>
        যে নম্বর থেকে পাঠিয়েছেন *
        <input type="tel" value={sender} required inputMode="tel" autoComplete="tel"
          onChange={(e) => setSender(e.target.value)} placeholder="01XXXXXXXXX" />
      </label>
      <label>
        Transaction ID (TrxID) *
        <input value={trxId} required autoComplete="off"
          onChange={(e) => setTrxId(e.target.value)} placeholder="যেমন 9HX7K2LMNP" />
      </label>
      {error && <p className="form-error">{error}</p>}
      {info && <p className="form-info">{info}</p>}
      <button type="submit" className="checkout-btn" disabled={busy}>
        {busy ? "জমা হচ্ছে..." : "TrxID জমা দিন"}
      </button>
    </form>
  );
}
