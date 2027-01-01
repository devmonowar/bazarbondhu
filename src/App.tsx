import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Facebook,
  Headphones,
  Heart,
  Leaf,
  Menu,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBasket,
  ShoppingCart,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  categories as staticCategories,
  products as staticProducts,
  type Category,
  type Product,
} from "./products";
import {
  createOrder,
  fetchCatalog,
  isConfigured,
  isValidWhatsapp,
  paymentMethodLabel,
  signOut,
  submitPayment,
  useAuth,
  type PaymentMethod,
  type PlacedOrder,
  type ShopSettings,
} from "./supabase";
import Admin from "./Admin";
import Account from "./Account";
import AuthForm from "./AuthForm";
import { isMessengerConfigured, siteConfig } from "./config";
import "./App.css";

/** GitHub Pages-এর sub-path-এও ছবি যেন ঠিকমতো লোড হয় */
const asset = (path: string) =>
  /^(https?:|data:|\/)/.test(path)
    ? path
    : `${import.meta.env.BASE_URL}${path}`;

const ALL = "সব পণ্য";
type SortKey = "featured" | "name" | "price-low" | "price-high";

interface CartLine {
  id: number;
  qty: number;
}

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const taka = (n: number) => `৳${n.toLocaleString("bn-BD")}`;

function App() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>(ALL);
  const [sort, setSort] = useState<SortKey>("featured");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [cart, setCart] = useState<CartLine[]>(() => {
    const saved = load<unknown>("bazarbondhu-cart", []);
    if (!Array.isArray(saved)) return [];
    // Catalog load হওয়ার আগে ফেলবেন না — DB পণ্য (id>18) হারিয়ে যাবে।
    // এখানে শুধু আকার যাচাই; আসল যাচাই catalog আসার পর।
    return saved
      .filter(
        (l): l is CartLine =>
          typeof l === "object" &&
          l !== null &&
          Number.isInteger((l as CartLine).id) &&
          (l as CartLine).id > 0 &&
          Number.isInteger((l as CartLine).qty) &&
          (l as CartLine).qty > 0,
      )
      .map((l) => ({ id: l.id, qty: Math.min(100, l.qty) }));
  });
  const [favorites, setFavorites] = useState<number[]>(() => {
    const saved = load<unknown>("bazarbondhu-favorites", []);
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (id): id is number => typeof id === "number" && Number.isInteger(id) && id > 0,
    );
  });
  const [mobileMenu, setMobileMenu] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [toast, setToast] = useState("");
  const [notice, setNotice] = useState("");
  const [checkout, setCheckout] = useState({
    name: "",
    phone: "",
    address: "",
    note: "",
  });
  const [formError, setFormError] = useState("");
  const [catalog, setCatalog] = useState<{
    categories: Category[];
    products: Product[];
    settings: ShopSettings | null;
    fromDb: boolean;
    source: "db" | "static";
  }>({
    categories: staticCategories,
    products: staticProducts,
    settings: null,
    fromDb: false,
    source: "static",
  });
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const products = catalog.products;
  const categories = catalog.categories;
  const settings = catalog.settings;
  const {
    user,
    profile,
    loading: authLoading,
    passwordRecovery,
    clearPasswordRecovery,
  } = useAuth();
  const [route, setRoute] = useState(() => window.location.hash);
  const [authOpen, setAuthOpen] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [trx, setTrx] = useState({ sender: "", trxId: "" });
  const [trxDone, setTrxDone] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    try {
      localStorage.setItem("bazarbondhu-cart", JSON.stringify(cart));
    } catch {
      /* সংরক্ষণ না হলেও সাইট চলবে */
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "bazarbondhu-favorites",
        JSON.stringify(favorites),
      );
    } catch {
      /* সংরক্ষণ না হলেও সাইট চলবে */
    }
  }, [favorites]);

  useEffect(() => {
    let alive = true;
    fetchCatalog().then((c) => {
      if (!alive) return;
      setCatalog(c);
      setCatalogLoaded(true);
      // Catalog নিশ্চিত হলে তবেই cart/favorites যাচাই।
      // DB বন্ধ থাকলে (static fallback) DB পণ্য ফেলা যাবে না।
      if (!isConfigured || c.fromDb) {
        const ids = new Set(c.products.map((p) => p.id));
        setCart((prev) => prev.filter((l) => ids.has(l.id)));
        setFavorites((prev) => prev.filter((id) => ids.has(id)));
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onHash = () => {
      setRoute(window.location.hash);
      setAccountMenu(false);
      if (window.location.hash === "#admin" || window.location.hash === "#account") {
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCartOpen(false);
        setSelected(null);
        setMobileMenu(false);
        setAuthOpen(false);
        setAccountMenu(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  };

  const cartCount = cart.reduce((sum, l) => sum + l.qty, 0);

  const cartLines = cart
    .map((line) => ({
      ...line,
      product: products.find((p) => p.id === line.id)!,
    }))
    .filter((l) => l.product);

  const pricedTotal = cartLines.reduce(
    (sum, l) =>
      l.product.price !== null ? sum + l.product.price * l.qty : sum,
    0,
  );
  const hasUnpriced = cartLines.some((l) => l.product.price === null);
  const hasPriced = cartLines.some((l) => l.product.price !== null);

  const bkashReady = Boolean(settings?.bkash_number?.trim());
  const nagadReady = Boolean(settings?.nagad_number?.trim());
  const paymentOptionDisabled = (m: PaymentMethod) =>
    (m === "bkash" && !bkashReady) ||
    (m === "nagad" && !nagadReady) ||
    (m !== "cod" && hasUnpriced);

  useEffect(() => {
    if (paymentMethod !== "cod" && paymentOptionDisabled(paymentMethod)) {
      setPaymentMethod("cod");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethod, bkashReady, nagadReady, hasUnpriced]);


  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const inCategory =
        activeCategory === ALL || p.category === activeCategory;
      const inSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const inFavorites = !onlyFavorites || favorites.includes(p.id);
      return inCategory && inSearch && inFavorites;
    });
    const sorted = [...list];
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name, "bn"));
    if (sort === "featured")
      sorted.sort(
        (a, b) => Number(b.featured ?? false) - Number(a.featured ?? false),
      );
    if (sort === "price-low" || sort === "price-high") {
      sorted.sort((a, b) => {
        if (a.price === null) return 1;
        if (b.price === null) return -1;
        return sort === "price-low" ? a.price - b.price : b.price - a.price;
      });
    }
    return sorted;
  }, [activeCategory, search, sort, onlyFavorites, favorites, products]);

  const featured = products.filter((p) => p.featured);

  const addToCart = (id: number, qty = 1) => {
    const target = products.find((x) => x.id === id);
    if (target && target.inStock === false) {
      showToast("এই পণ্যটি এখন stock-এ নেই");
      return;
    }
    setCart((prev) => {
      const found = prev.find((l) => l.id === id);
      if (found)
        return prev.map((l) =>
          l.id === id ? { ...l, qty: Math.min(100, l.qty + qty) } : l,
        );
      return [...prev, { id, qty: Math.min(100, qty) }];
    });
    const p = products.find((x) => x.id === id);
    showToast(`${p?.name ?? "পণ্য"} কার্টে যোগ হয়েছে`);
  };

  const setQty = (id: number, qty: number) => {
    setCart((prev) =>
      qty <= 0
        ? prev.filter((l) => l.id !== id)
        : prev.map((l) =>
            l.id === id ? { ...l, qty: Math.min(100, qty) } : l,
          ),
    );
  };

  const toggleFavorite = (id: number) =>
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const goToProducts = (category?: string) => {
    if (category) {
      setActiveCategory(category);
      setSearch("");
      setOnlyFavorites(false);
    }
    setMobileMenu(false);
    document
      .getElementById("products")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  const openWhatsApp = (message: string) => {
    const waNumber = isValidWhatsapp(settings?.whatsapp_number)
      ? settings!.whatsapp_number.trim()
      : siteConfig.whatsappNumber;
    if (!isValidWhatsapp(waNumber)) {
      setNotice(
        "WhatsApp নম্বর এখনো বসানো হয়নি। src/config.ts ফাইলে আসল নম্বর বসালে এই বোতাম কাজ করবে।",
      );
      return;
    }
    window.open(
      `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const openMessenger = (message: string) => {
    if (!isMessengerConfigured) {
      setNotice(
        "Messenger লিংক এখনো বসানো হয়নি। src/config.ts ফাইলে আসল লিংক বসালে এই বোতাম কাজ করবে।",
      );
      return;
    }
    // Messenger-এ সরাসরি লেখা পাঠানো যায় না, তাই অর্ডারের লেখা
    // clipboard-এ copy করে দেওয়া হয় যাতে paste করা যায়।
    window.open(siteConfig.messengerUrl, "_blank", "noopener,noreferrer");
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(message)
        .then(() =>
          showToast("অর্ডারের লেখা copy হয়েছে — Messenger-এ paste করুন"),
        )
        .catch(() =>
          setNotice(
            "অর্ডারের লেখা copy করা যায়নি। Messenger-এ অর্ডারটি নিজে লিখে পাঠান।",
          ),
        );
    } else {
      setNotice(
        "এই browser-এ copy করা যাচ্ছে না। Messenger-এ অর্ডারটি নিজে লিখে পাঠান।",
      );
    }
  };

  const orderMessage = () => {
    const lines = cartLines.map((l, i) => {
      const price =
        l.product.price !== null
          ? ` — ${taka(l.product.price)} × ${l.qty} = ${taka(l.product.price * l.qty)}`
          : " — দাম জানাবেন";
      return `${i + 1}. ${l.product.name} (${l.qty} ${l.product.unit})${price}`;
    });
    const parts = [
      `আসসালামু আলাইকুম ${siteConfig.shopName}।`,
      "",
      "আমি নিচের পণ্যগুলো অর্ডার করতে চাই:",
      ...lines,
    ];
    if (hasPriced) parts.push("", `মোট (দাম দেওয়া পণ্য): ${taka(pricedTotal)}`);
    if (hasUnpriced) parts.push("বাকি পণ্যের দাম জানাবেন।");
    if (checkout.name.trim()) parts.push("", `নাম: ${checkout.name.trim()}`);
    if (checkout.phone.trim()) parts.push(`মোবাইল: ${checkout.phone.trim()}`);
    if (checkout.address.trim())
      parts.push(`ঠিকানা: ${checkout.address.trim()}`);
    if (checkout.note.trim()) parts.push(`নোট: ${checkout.note.trim()}`);
    return parts.join("\n");
  };

  const validateCheckout = () => {
    if (cartLines.length === 0) return false;
    if (!checkout.name.trim() || !checkout.phone.trim() || !checkout.address.trim()) {
      setFormError("অর্ডার পাঠাতে নাম, মোবাইল নম্বর ও ঠিকানা দিন।");
      return false;
    }
    const digits = checkout.phone
      .replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))
      .replace(/[\s-]/g, "")
      .replace(/^\+?880/, "0");
    if (!/^01[3-9]\d{8}$/.test(digits)) {
      setFormError("মোবাইল নম্বরটি ঠিকভাবে দিন (01 দিয়ে শুরু, ১১ সংখ্যা)।");
      return false;
    }
    setFormError("");
    return true;
  };

  const sendOrder = () => {
    if (validateCheckout()) openWhatsApp(orderMessage());
  };

  const sendMessengerOrder = () => {
    if (validateCheckout()) openMessenger(orderMessage());
  };

  const placeOnlineOrder = async () => {
    if (!validateCheckout()) return;
    setPlacing(true);
    setFormError("");
    try {
      const order = await createOrder({
        name: checkout.name.trim(),
        phone: checkout.phone.trim(),
        address: checkout.address.trim(),
        note: checkout.note.trim(),
        paymentMethod,
        items: cartLines.map((l) => ({
          product_id: l.product.id,
          quantity: l.qty,
        })),
      });
      setPlacedOrder(order);
      setTrxDone(false);
      setCart([]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setFormError(
        msg && /[\u0980-\u09FF]/.test(msg)
          ? msg
          : "অর্ডার দেওয়া যায়নি। আবার চেষ্টা করুন, অথবা WhatsApp-এ অর্ডার করুন।",
      );
    } finally {
      setPlacing(false);
    }
  };

  const sendTrx = async () => {
    if (!placedOrder) return;
    if (!trx.sender.trim() || !trx.trxId.trim()) {
      setFormError("যে নম্বর থেকে টাকা পাঠিয়েছেন ও TrxID — দুটোই দিন।");
      return;
    }
    setPlacing(true);
    setFormError("");
    try {
      await submitPayment({
        orderId: placedOrder.id,
        method: paymentMethod,
        senderNumber: trx.sender.trim(),
        trxId: trx.trxId.trim(),
      });
      setTrxDone(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setFormError(
        /duplicate|unique/i.test(msg)
          ? "এই TrxID আগেই ব্যবহার হয়েছে। ঠিক TrxID দিন।"
          : msg && /[\u0980-\u09FF]/.test(msg)
            ? msg
            : "TrxID জমা দেওয়া যায়নি। আবার চেষ্টা করুন।",
      );
    } finally {
      setPlacing(false);
    }
  };

  const closeCart = () => {
    setCartOpen(false);
    setPlacedOrder(null);
    setTrx({ sender: "", trxId: "" });
    setTrxDone(false);
    setFormError("");
  };

  const priceLabel = (p: Product) =>
    p.price !== null ? (
      <>
        <strong>{taka(p.price)}</strong>
        <small> / {p.unit}</small>
      </>
    ) : (
      <span className="price-ask">দাম জানতে যোগাযোগ করুন</span>
    );

  const productCard = (product: Product) => (
    <article className="product-card" key={product.id}>
      <div className="product-image">
        <button
          className="product-image-btn"
          onClick={() => {
            setSelected(product);
            setDetailQty(1);
          }}
          aria-label={`${product.name}-এর বিস্তারিত দেখুন`}
        >
          <img src={asset(product.image)} alt={product.name} loading="lazy" />
        </button>
        {product.featured && <span className="featured-badge">বাছাই করা</span>}
        {product.inStock === false && (
          <span className="stock-badge">Stock নেই</span>
        )}
        <button
          className={`favorite ${favorites.includes(product.id) ? "liked" : ""}`}
          onClick={() => toggleFavorite(product.id)}
          aria-label={
            favorites.includes(product.id)
              ? "পছন্দের তালিকা থেকে বাদ দিন"
              : "পছন্দের তালিকায় যোগ করুন"
          }
        >
          <Heart
            size={19}
            fill={favorites.includes(product.id) ? "currentColor" : "none"}
          />
        </button>
        <button
          className="add-cart"
          disabled={product.inStock === false}
          onClick={() => addToCart(product.id)}
        >
          <Plus size={17} />{" "}
          {product.inStock === false ? "Stock নেই" : "কার্টে যোগ করুন"}
        </button>
      </div>
      <div className="product-info">
        <span>{product.category}</span>
        <h3>
          <button
            className="product-name-btn"
            onClick={() => {
              setSelected(product);
              setDetailQty(1);
            }}
          >
            {product.name}
          </button>
        </h3>
        <p>{product.description}</p>
        <div className="product-price">{priceLabel(product)}</div>
        <button
          className="product-link"
          onClick={() => {
            setSelected(product);
            setDetailQty(1);
          }}
        >
          বিস্তারিত দেখুন <ChevronRight size={17} />
        </button>
      </div>
    </article>
  );

  if (route === "#admin" || route === "#account") {
    return (
      <div className="site">
        {route === "#admin" ? (
          <Admin user={user} profile={profile} loading={authLoading} />
        ) : (
          <Account user={user} profile={profile} loading={authLoading} />
        )}
        {passwordRecovery && (
          <div className="overlay">
            <div className="auth-modal" role="dialog" aria-label="নতুন password">
              <button
                className="modal-close"
                onClick={clearPasswordRecovery}
                aria-label="বন্ধ করুন"
              >
                <X />
              </button>
              <h3>নতুন password বসান</h3>
              <AuthForm
                passwordRecovery
                onRecoveryDone={clearPasswordRecovery}
              />
            </div>
          </div>
        )}
        {toast && (
          <div className="toast" role="status">
            <Check size={17} /> {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="site">
      <div className="announcement">
        <Leaf size={15} />
        <span>স্বাগতম {siteConfig.shopName}-তে | আপনার প্রতিদিনের বাজারের সঙ্গী</span>
        <Leaf size={15} />
      </div>

      <header className="header">
        <div className="header-inner">
          <button
            className="menu-btn"
            onClick={() => setMobileMenu(!mobileMenu)}
            aria-label="মেনু খুলুন বা বন্ধ করুন"
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>

          <a href="#home" className="brand">
            <span className="brand-mark">
              <ShoppingBasket size={25} />
            </span>
            <span>
              <span className="brand-name">{siteConfig.shopName}</span>
              <span className="brand-subtitle">{siteConfig.tagline}</span>
            </span>
          </a>

          <div className="search-box">
            <Search size={19} />
            <input
              type="search"
              placeholder="আপনার প্রয়োজনীয় পণ্য খুঁজুন..."
              value={search}
              aria-label="পণ্য খুঁজুন"
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") goToProducts();
              }}
            />
            <button onClick={() => goToProducts()}>খুঁজুন</button>
          </div>

          <div className="header-actions">
            {isConfigured && (
            <div className="account-wrap">
              <button
                className="icon-button account-button"
                onClick={() =>
                  user ? setAccountMenu(!accountMenu) : setAuthOpen(true)
                }
                aria-label={user ? "আমার account" : "Login করুন"}
              >
                <User size={21} />
                <span>{user ? profile?.name?.split(" ")[0] || "Account" : "Login"}</span>
              </button>
              {user && accountMenu && (
                <div className="account-menu">
                  <a href="#account">আমার অর্ডার</a>
                  {profile?.role === "admin" && (
                    <a href="#admin">Admin Dashboard</a>
                  )}
                  <button
                    onClick={() => {
                      setAccountMenu(false);
                      void signOut();
                    }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
            )}
            <button
              className={`icon-button ${onlyFavorites ? "active" : ""}`}
              onClick={() => {
                setOnlyFavorites(!onlyFavorites);
                goToProducts();
              }}
              aria-label="পছন্দের পণ্য দেখুন"
            >
              <Heart
                size={21}
                fill={onlyFavorites ? "currentColor" : "none"}
              />
              {favorites.length > 0 && <b>{favorites.length}</b>}
            </button>
            <button
              className="cart-button"
              onClick={() => setCartOpen(true)}
              aria-label="শপিং কার্ট খুলুন"
            >
              <ShoppingCart size={22} />
              <span>কার্ট</span>
              {cartCount > 0 && <b>{cartCount}</b>}
            </button>
          </div>
        </div>

        <nav className={`navigation ${mobileMenu ? "open" : ""}`}>
          <a href="#home" onClick={() => setMobileMenu(false)}>হোম</a>
          <a href="#categories" onClick={() => setMobileMenu(false)}>ক্যাটাগরি</a>
          <a href="#products" onClick={() => setMobileMenu(false)}>সকল পণ্য</a>
          <a href="#about" onClick={() => setMobileMenu(false)}>আমাদের সম্পর্কে</a>
          <a href="#contact" onClick={() => setMobileMenu(false)}>যোগাযোগ</a>
        </nav>
      </header>

      {notice && (
        <div className="notice" role="alert">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="বন্ধ করুন">
            <X size={17} />
          </button>
        </div>
      )}

      {(authOpen || passwordRecovery) && (
        <div
          className="overlay"
          onClick={() => {
            if (!passwordRecovery) setAuthOpen(false);
          }}
        >
          <div
            className="auth-modal"
            role="dialog"
            aria-label="Login"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => {
                setAuthOpen(false);
                clearPasswordRecovery();
              }}
              aria-label="বন্ধ করুন"
            >
              <X />
            </button>
            <h3>{passwordRecovery ? "নতুন password বসান" : "আপনার account"}</h3>
            <AuthForm
              passwordRecovery={passwordRecovery}
              onRecoveryDone={clearPasswordRecovery}
              onDone={() => setAuthOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Cart drawer */}
      {cartOpen && (
        <div className="overlay" onClick={closeCart}>
          <aside
            className="cart-panel"
            role="dialog"
            aria-label="আপনার শপিং কার্ট"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cart-heading">
              <h3>আপনার শপিং কার্ট</h3>
              <button onClick={closeCart} aria-label="কার্ট বন্ধ করুন">
                <X />
              </button>
            </div>

            {placedOrder ? (
              <div className="order-success">
                <Check size={42} />
                <h4>অর্ডার হয়ে গেছে!</h4>
                <p>
                  অর্ডার নম্বর: <strong>{placedOrder.order_no}</strong>
                </p>
                <p>মোট: <strong>{taka(placedOrder.total)}</strong>
                  {placedOrder.delivery_charge > 0 &&
                    ` (ডেলিভারি চার্জ ${taka(placedOrder.delivery_charge)}সহ)`}
                </p>
                {paymentMethod === "cod" ? (
                  <p>পণ্য হাতে পেয়ে টাকা পরিশোধ করুন। ধন্যবাদ!</p>
                ) : trxDone ? (
                  <p>
                    TrxID জমা হয়েছে। আমরা যাচাই করে অর্ডার নিশ্চিত করব।
                    ধন্যবাদ!
                  </p>
                ) : (
                  <div className="trx-form">
                    <p>
                      {paymentMethodLabel[paymentMethod]}-এ{" "}
                      <strong>{taka(placedOrder.total)}</strong> পাঠান এই
                      নম্বরে:{" "}
                      <strong>
                        {(paymentMethod === "bkash"
                          ? settings?.bkash_number
                          : settings?.nagad_number) || "নম্বর শীঘ্রই জানানো হবে"}
                      </strong>
                    </p>
                    <p>টাকা পাঠানোর পর নিচে তথ্য দিন:</p>
                    <label>
                      যে নম্বর থেকে পাঠিয়েছেন *
                      <input
                        type="tel"
                        value={trx.sender}
                        onChange={(e) => setTrx({ ...trx, sender: e.target.value })}
                        placeholder="01XXXXXXXXX"
                        inputMode="tel"
                        autoComplete="tel"
                        name="sender-number"
                      />
                    </label>
                    <label>
                      Transaction ID (TrxID) *
                      <input
                        autoComplete="off"
                        name="trx-id"
                        value={trx.trxId}
                        onChange={(e) => setTrx({ ...trx, trxId: e.target.value })}
                        placeholder="যেমন 9HX7K2LMNP"
                      />
                    </label>
                    {formError && <p className="form-error">{formError}</p>}
                    <button
                      className="checkout-btn"
                      disabled={placing}
                      onClick={() => void sendTrx()}
                    >
                      {placing ? "জমা হচ্ছে..." : "TrxID জমা দিন"}
                    </button>
                    <button className="text-btn" onClick={closeCart}>
                      পরে দেব
                    </button>
                  </div>
                )}
                {(paymentMethod === "cod" || trxDone) && (
                  <button className="primary-btn dark" onClick={closeCart}>
                    ঠিক আছে
                  </button>
                )}
              </div>
            ) : cartLines.length === 0 ? (
              <div className="empty-cart">
                <ShoppingCart size={40} />
                <p>আপনার কার্ট এখন খালি।</p>
                <button
                  className="primary-btn dark"
                  onClick={() => {
                    setCartOpen(false);
                    goToProducts();
                  }}
                >
                  পণ্য দেখুন <ArrowRight size={17} />
                </button>
              </div>
            ) : (
              <>
                {cartLines.map(({ product, qty }) => (
                  <div className="cart-item" key={product.id}>
                    <img src={asset(product.image)} alt={product.name} />
                    <div className="cart-item-info">
                      <strong>{product.name}</strong>
                      <small>
                        {product.price !== null
                          ? `${taka(product.price)} / ${product.unit}`
                          : "দাম জানতে যোগাযোগ করুন"}
                      </small>
                      <div className="qty-control">
                        <button
                          onClick={() => setQty(product.id, qty - 1)}
                          aria-label="পরিমাণ কমান"
                        >
                          <Minus size={15} />
                        </button>
                        <span>
                          {qty} {product.unit}
                        </span>
                        <button
                          onClick={() => setQty(product.id, qty + 1)}
                          aria-label="পরিমাণ বাড়ান"
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                    </div>
                    <div className="cart-item-side">
                      {product.price !== null && (
                        <strong>{taka(product.price * qty)}</strong>
                      )}
                      <button
                        onClick={() => setQty(product.id, 0)}
                        aria-label={`${product.name} কার্ট থেকে বাদ দিন`}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="cart-summary">
                  {hasPriced && (
                    <div>
                      <span>মোট (দাম দেওয়া পণ্য)</span>
                      <strong>{taka(pricedTotal)}</strong>
                    </div>
                  )}
                  {isConfigured && settings && settings.delivery_charge > 0 && (
                    <div>
                      <span>ডেলিভারি চার্জ</span>
                      <strong>{taka(settings.delivery_charge)}</strong>
                    </div>
                  )}
                  {hasPriced && (
                    <div className="grand-total">
                      <span>সর্বমোট{hasUnpriced ? " (দাম দেওয়া পণ্য + ডেলিভারি)" : ""}</span>
                      <strong>
                        {taka(
                          pricedTotal +
                            (isConfigured && settings
                              ? settings.delivery_charge
                              : 0),
                        )}
                      </strong>
                    </div>
                  )}
                  {!catalogLoaded && isConfigured && (
                    <p>পণ্যের তথ্য আনা হচ্ছে...</p>
                  )}
                  {hasUnpriced && (
                    <p>কিছু পণ্যের দাম দেওয়া নেই — অর্ডারের সময় দাম জানানো হবে।</p>
                  )}
                  <button className="clear-cart" onClick={() => setCart([])}>
                    কার্ট খালি করুন
                  </button>
                </div>

                <form
                  className="checkout-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (isConfigured) void placeOnlineOrder();
                    else sendOrder();
                  }}
                >
                  <h4>অর্ডারের তথ্য</h4>
                  <label>
                    আপনার নাম *
                    <input
                      autoComplete="name"
                      name="name"
                      value={checkout.name}
                      onChange={(e) =>
                        setCheckout({ ...checkout, name: e.target.value })
                      }
                      placeholder="নাম লিখুন"
                    />
                  </label>
                  <label>
                    মোবাইল নম্বর *
                    <input
                      type="tel"
                      autoComplete="tel"
                      name="phone"
                      value={checkout.phone}
                      onChange={(e) =>
                        setCheckout({ ...checkout, phone: e.target.value })
                      }
                      placeholder="01XXXXXXXXX"
                      inputMode="tel"
                    />
                  </label>
                  <label>
                    ঠিকানা *
                    <input
                      autoComplete="street-address"
                      name="address"
                      value={checkout.address}
                      onChange={(e) =>
                        setCheckout({ ...checkout, address: e.target.value })
                      }
                      placeholder="বাসা/রোড/এলাকা"
                    />
                  </label>
                  <label>
                    নোট (ঐচ্ছিক)
                    <input
                      value={checkout.note}
                      onChange={(e) =>
                        setCheckout({ ...checkout, note: e.target.value })
                      }
                      placeholder="কিছু বলতে চাইলে লিখুন"
                    />
                  </label>
                  {isConfigured && (
                    <fieldset className="payment-choice">
                      <legend>পেমেন্টের মাধ্যম</legend>
                      {(["bkash", "nagad", "cod"] as PaymentMethod[]).map(
                        (m) => {
                          const disabled = paymentOptionDisabled(m);
                          return (
                            <label
                              key={m}
                              className={`check-label${disabled ? " option-disabled" : ""}`}
                            >
                              <input
                                type="radio"
                                name="payment-method"
                                checked={paymentMethod === m}
                                disabled={disabled}
                                onChange={() => setPaymentMethod(m)}
                              />
                              {paymentMethodLabel[m]}
                              {m === "bkash" && settings?.bkash_number
                                ? ` (${settings.bkash_number})`
                                : ""}
                              {m === "nagad" && settings?.nagad_number
                                ? ` (${settings.nagad_number})`
                                : ""}
                              {m === "bkash" && !bkashReady
                                ? " — নম্বর এখনো বসানো হয়নি"
                                : ""}
                              {m === "nagad" && !nagadReady
                                ? " — নম্বর এখনো বসানো হয়নি"
                                : ""}
                            </label>
                          );
                        },
                      )}
                      {hasUnpriced && (
                        <p className="payment-note">
                          কার্টে দাম ছাড়া পণ্য আছে, তাই বিকাশ/নগদে অর্ডার করা
                          যাবে না। ক্যাশ অন ডেলিভারি বা WhatsApp-এ অর্ডার করুন।
                        </p>
                      )}
                      {paymentMethod !== "cod" && (
                        <p className="payment-note">
                          অর্ডার করার পর টাকা পাঠিয়ে TrxID জমা দিতে হবে। আমরা
                          যাচাই করে অর্ডার নিশ্চিত করব।
                        </p>
                      )}
                    </fieldset>
                  )}
                  {formError && <p className="form-error">{formError}</p>}
                  {isConfigured && (
                    <button
                      type="submit"
                      className="checkout-btn"
                      disabled={placing}
                    >
                      {placing ? "অর্ডার হচ্ছে..." : "অর্ডার করুন"}{" "}
                      <ArrowRight size={17} />
                    </button>
                  )}
                  <button
                    type={isConfigured ? "button" : "submit"}
                    className={isConfigured ? "messenger-checkout" : "checkout-btn"}
                    onClick={isConfigured ? sendOrder : undefined}
                  >
                    WhatsApp-এ অর্ডার করুন <ArrowRight size={17} />
                  </button>
                  <button
                    type="button"
                    className="messenger-checkout"
                    onClick={sendMessengerOrder}
                  >
                    Messenger-এ অর্ডার করুন
                  </button>
                </form>
              </>
            )}
          </aside>
        </div>
      )}

      {/* Product details */}
      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          <div
            className="detail-modal"
            role="dialog"
            aria-label={`${selected.name}-এর বিস্তারিত`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelected(null)}
              aria-label="বন্ধ করুন"
            >
              <X />
            </button>
            <div className="detail-image">
              <img src={asset(selected.image)} alt={selected.name} />
            </div>
            <div className="detail-info">
              <span className="detail-category">{selected.category}</span>
              <h3>{selected.name}</h3>
              <p>{selected.description}</p>
              <div className="product-price big">{priceLabel(selected)}</div>
              <div className="detail-actions">
                <div className="qty-control">
                  <button
                    onClick={() => setDetailQty(Math.max(1, detailQty - 1))}
                    aria-label="পরিমাণ কমান"
                  >
                    <Minus size={16} />
                  </button>
                  <span>
                    {detailQty} {selected.unit}
                  </span>
                  <button
                    onClick={() => setDetailQty(Math.min(100, detailQty + 1))}
                    aria-label="পরিমাণ বাড়ান"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <button
                  className="checkout-btn"
                  disabled={selected.inStock === false}
                  onClick={() => {
                    addToCart(selected.id, detailQty);
                    setSelected(null);
                    setCartOpen(true);
                  }}
                >
                  <ShoppingCart size={18} />{" "}
                  {selected.inStock === false ? "Stock নেই" : "কার্টে যোগ করুন"}
                </button>
              </div>
              <button
                className="ask-btn"
                onClick={() =>
                  openWhatsApp(
                    `আসসালামু আলাইকুম ${siteConfig.shopName}। "${selected.name}" পণ্যটি সম্পর্কে জানতে চাই।`,
                  )
                }
              >
                <MessageCircle size={18} /> WhatsApp-এ এই পণ্য সম্পর্কে জানুন
              </button>
            </div>
          </div>
        </div>
      )}

      <main>
        <section className="hero" id="home">
          <div className="hero-background">
            <img src={asset("images/hero-grocery.jpg")} alt="নিত্যপণ্যের সংগ্রহ" />
          </div>
          <div className="hero-shade" />
          <div className="hero-content">
            <span className="hero-label">আপনার প্রতিদিনের বাজার</span>
            <h1>
              বাজার হোক
              <br />
              <em>আরও সহজ!</em>
            </h1>
            <p>
              মুদি পণ্য থেকে শুরু করে তাজা শাকসবজি, ফলমূল ও দৈনন্দিন
              প্রয়োজনীয় সামগ্রী— সবকিছুর জন্য {siteConfig.shopName}।
            </p>
            <div className="hero-actions">
              <a href="#categories" className="primary-btn">
                পণ্য দেখুন <ArrowRight size={19} />
              </a>
              <a href="#about" className="secondary-btn">
                আরও জানুন
              </a>
            </div>
            <div className="hero-note">
              <span /> আপনার প্রয়োজন, আমাদের আয়োজন
            </div>
          </div>
        </section>

        <section className="intro">
          <div className="intro-icon">
            <Leaf size={28} />
          </div>
          <span className="eyebrow">WELCOME TO BAZARBONDHU</span>
          <h2>
            প্রতিদিনের প্রয়োজন,
            <br />
            <em>এক জায়গায়।</em>
          </h2>
          <p>
            আপনার দৈনন্দিন জীবনের প্রয়োজনীয় পণ্যগুলো সহজে খুঁজে পেতে
            ঘুরে দেখুন আমাদের বিভিন্ন ক্যাটাগরি ও পণ্যের কালেকশন।
          </p>
        </section>

        <section className="categories section" id="categories">
          <div className="section-title">
            <div>
              <span className="eyebrow">SHOP BY CATEGORY</span>
              <h2>
                পণ্যের <em>ক্যাটাগরি</em>
              </h2>
              <p>আপনার প্রয়োজনীয় পণ্য বেছে নিন।</p>
            </div>
            <button className="view-link" onClick={() => goToProducts(ALL)}>
              সব দেখুন <ArrowRight size={17} />
            </button>
          </div>

          <div className="category-grid">
            {categories.map((category) => (
              <button
                className="category-card"
                key={category.name}
                onClick={() => goToProducts(category.name)}
              >
                <span className="category-image">
                  <img
                    src={asset(category.image)}
                    alt={category.name}
                    loading="lazy"
                  />
                  <span className="category-shade" />
                </span>
                <span className="category-info">
                  <span>
                    <strong>{category.name}</strong>
                    <small>{category.en}</small>
                  </span>
                  <span className="category-arrow">
                    <ArrowRight size={18} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {featured.length > 0 && (
          <section className="featured section">
            <div className="section-title">
              <div>
                <span className="eyebrow">FEATURED</span>
                <h2>
                  বাছাই করা <em>পণ্য</em>
                </h2>
                <p>আমাদের বাছাই করা কিছু পণ্য।</p>
              </div>
            </div>
            <div className="product-grid">{featured.map(productCard)}</div>
          </section>
        )}

        <section className="products-section section" id="products">
          <div className="section-title">
            <div>
              <span className="eyebrow">EXPLORE OUR COLLECTION</span>
              <h2>
                আমাদের <em>পণ্যসমূহ</em>
              </h2>
              <p>
                {onlyFavorites
                  ? "আপনার পছন্দের পণ্যগুলো দেখানো হচ্ছে।"
                  : "প্রয়োজনীয় পণ্য খুঁজে নিন এক জায়গায়।"}
              </p>
            </div>
            <label className="sort-box">
              সাজান
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="পণ্য সাজান"
              >
                <option value="featured">বাছাই করা আগে</option>
                <option value="name">নাম অনুযায়ী</option>
                <option value="price-low">দাম: কম থেকে বেশি</option>
                <option value="price-high">দাম: বেশি থেকে কম</option>
              </select>
            </label>
          </div>

          <div className="filter-tabs">
            {[ALL, ...categories.map((c) => c.name)].map((category) => (
              <button
                key={category}
                className={activeCategory === category ? "active" : ""}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          {search.trim() && (
            <p className="search-result">
              “{search.trim()}” খুঁজে {filteredProducts.length}টি পণ্য পাওয়া
              গেছে।
              <button onClick={() => setSearch("")}>খোঁজা বাতিল করুন</button>
            </p>
          )}

          <div className="product-grid">
            {filteredProducts.map(productCard)}
          </div>

          {filteredProducts.length === 0 && (
            <div className="empty-state">
              <Search size={35} />
              <h3>কোনো পণ্য পাওয়া যায়নি</h3>
              <p>অন্য কোনো শব্দ দিয়ে খুঁজে দেখুন।</p>
            </div>
          )}

          <div className="all-products">
            <button
              onClick={() => {
                setActiveCategory(ALL);
                setSearch("");
                setOnlyFavorites(false);
              }}
            >
              সব পণ্য দেখুন <ArrowRight size={18} />
            </button>
          </div>
        </section>

        <section
          className="feature-banner"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(13,58,35,.93), rgba(13,58,35,.56)), url(${asset("images/hero-grocery.jpg")})`,
          }}
        >
          <div className="feature-content">
            <span className="eyebrow">YOUR DAILY SHOPPING PARTNER</span>
            <h2>
              প্রতিদিনের বাজারে
              <br />
              <em>{siteConfig.shopName} পাশে।</em>
            </h2>
            <p>
              নিত্যপ্রয়োজনীয় পণ্যের বিভিন্ন ক্যাটাগরি ঘুরে দেখুন এবং আপনার
              প্রয়োজন অনুযায়ী পণ্য বেছে নিন।
            </p>
            <a href="#products" className="primary-btn">
              কেনাকাটা শুরু করুন <ArrowRight size={18} />
            </a>
          </div>
        </section>

        <section className="why-section section" id="about">
          <div className="center-title">
            <span className="eyebrow">WHY BAZARBONDHU</span>
            <h2>
              কেন <em>{siteConfig.shopName}?</em>
            </h2>
            <p>
              আপনার বাজারের অভিজ্ঞতাকে সহজ ও সুবিধাজনক করার উদ্দেশ্যে
              আমাদের আয়োজন।
            </p>
          </div>

          <div className="benefit-grid">
            <div className="benefit-card">
              <div className="benefit-icon">
                <ShoppingBasket />
              </div>
              <h3>বিভিন্ন ক্যাটাগরি</h3>
              <p>মুদি, তাজা পণ্য, খাবার ও ঘরোয়া প্রয়োজনীয় পণ্যের সংগ্রহ।</p>
            </div>
            <div className="benefit-card">
              <div className="benefit-icon">
                <MessageCircle />
              </div>
              <h3>সহজ যোগাযোগ</h3>
              <p>WhatsApp অথবা Messenger-এর মাধ্যমে যোগাযোগ করতে পারবেন।</p>
            </div>
            <div className="benefit-card">
              <div className="benefit-icon">
                <Headphones />
              </div>
              <h3>সরাসরি সহায়তা</h3>
              <p>পণ্য সম্পর্কে জানতে সরাসরি আমাদের সঙ্গে যোগাযোগ করুন।</p>
            </div>
            <div className="benefit-card">
              <div className="benefit-icon">
                <ShieldCheck />
              </div>
              <h3>সহজ অর্ডার</h3>
              <p>কার্টে পণ্য যোগ করে এক ক্লিকে WhatsApp-এ অর্ডার পাঠান।</p>
            </div>
          </div>
        </section>

        <section className="contact-section section" id="contact">
          <div className="contact-box">
            <div>
              <span className="eyebrow">GET IN TOUCH</span>
              <h2>
                কিছু জানতে চান?
                <br />
                <em>আমরা আছি পাশে।</em>
              </h2>
              <p>পণ্য ও অর্ডার সম্পর্কে জানতে আমাদের সঙ্গে যোগাযোগ করুন।</p>
            </div>
            <div className="contact-actions">
              <button
                className="whatsapp-btn"
                onClick={() =>
                  openWhatsApp(
                    `আসসালামু আলাইকুম ${siteConfig.shopName}। পণ্য সম্পর্কে জানতে চাই।`,
                  )
                }
              >
                <MessageCircle size={20} /> WhatsApp
              </button>
              <button
                className="messenger-btn"
                onClick={() =>
                  openMessenger(
                    `আসসালামু আলাইকুম ${siteConfig.shopName}। পণ্য সম্পর্কে জানতে চাই।`,
                  )
                }
              >
                <Facebook size={20} /> Messenger
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-grid">
          <div className="footer-brand">
            <a href="#home" className="brand footer-logo">
              <span className="brand-mark">
                <ShoppingBasket size={25} />
              </span>
              <span>
                <span className="brand-name">{siteConfig.shopName}</span>
                <span className="brand-subtitle">{siteConfig.tagline}</span>
              </span>
            </a>
            <p>
              আপনার প্রতিদিনের প্রয়োজনীয় পণ্যের জন্য একটি সহজ অনলাইন
              শপিং গন্তব্য।
            </p>
            <div className="social-links">
              <button
                onClick={() =>
                  openMessenger(`আসসালামু আলাইকুম ${siteConfig.shopName}`)
                }
                aria-label="Messenger"
              >
                <Facebook />
              </button>
              <button
                onClick={() =>
                  openWhatsApp(`আসসালামু আলাইকুম ${siteConfig.shopName}`)
                }
                aria-label="WhatsApp"
              >
                <MessageCircle />
              </button>
            </div>
          </div>

          <div className="footer-column">
            <h3>দ্রুত লিংক</h3>
            <a href="#home">হোম</a>
            <a href="#categories">ক্যাটাগরি</a>
            <a href="#products">সকল পণ্য</a>
            <a href="#about">আমাদের সম্পর্কে</a>
          </div>

          <div className="footer-column">
            <h3>ক্যাটাগরি</h3>
            {categories.map((c) => (
              <button key={c.name} onClick={() => goToProducts(c.name)}>
                {c.name}
              </button>
            ))}
          </div>

          <div className="footer-column">
            <h3>যোগাযোগ</h3>
            <button
              onClick={() =>
                openWhatsApp(`আসসালামু আলাইকুম ${siteConfig.shopName}`)
              }
            >
              WhatsApp
            </button>
            <button
              onClick={() =>
                openMessenger(`আসসালামু আলাইকুম ${siteConfig.shopName}`)
              }
            >
              Messenger
            </button>
            <a href="#contact">যোগাযোগ করুন</a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {siteConfig.shopName}. All rights
            reserved.
          </span>
          <span>{siteConfig.tagline}</span>
        </div>
      </footer>

      <button
        className="floating-whatsapp"
        onClick={() =>
          openWhatsApp(`আসসালামু আলাইকুম ${siteConfig.shopName}`)
        }
        aria-label="WhatsApp-এ যোগাযোগ করুন"
      >
        <MessageCircle size={25} />
      </button>

      {toast && (
        <div className="toast" role="status">
          <Check size={17} /> {toast}
        </div>
      )}
    </div>
  );
}

export default App;
