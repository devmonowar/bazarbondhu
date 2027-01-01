import { useState } from "react";
import { isConfigured, resetPassword, signIn, signUp, updatePassword } from "./supabase";

/** Login / নতুন account ফর্ম — header modal, account ও admin page-এ ব্যবহৃত হয় */
export default function AuthForm({
  onDone,
  passwordRecovery = false,
  onRecoveryDone,
}: {
  onDone?: () => void;
  passwordRecovery?: boolean;
  onRecoveryDone?: () => void;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");

  if (!isConfigured) {
    return (
      <p className="setup-note">
        অনলাইন অর্ডার ও login সিস্টেম এখনো চালু হয়নি। Supabase connect হলেই
        এখানে login করা যাবে।
      </p>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (mode === "signup") {
        const data = await signUp(email.trim(), password, name.trim(), phone.trim());
        if (!data.session) {
          setInfo(
            "Account তৈরি হয়েছে। Email-এ পাঠানো লিংকে click করে নিশ্চিত করুন, তারপর login করুন।",
          );
          setMode("login");
          return;
        }
      } else {
        await signIn(email.trim(), password);
      }
      onDone?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        /invalid login credentials/i.test(msg)
          ? "Email অথবা password ঠিক নয়।"
          : /already registered/i.test(msg)
            ? "এই email দিয়ে আগেই account আছে। Login করুন।"
            : /password/i.test(msg) && /6|least|short/i.test(msg)
              ? "Password কমপক্ষে ৬ অক্ষরের হতে হবে।"
              : "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।",
      );
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    setError("");
    setInfo("");
    if (!email.trim()) {
      setError("আগে আপনার email লিখুন, তারপর এই বোতামে চাপ দিন।");
      return;
    }
    try {
      await resetPassword(email.trim());
      setInfo("Password বদলানোর লিংক আপনার email-এ পাঠানো হয়েছে।");
    } catch {
      setError("লিংক পাঠানো যায়নি। Email ঠিক আছে কিনা দেখুন।");
    }
  };

  if (passwordRecovery) {
    const submitNewPassword = async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");
      setInfo("");
      if (newPassword.length < 6) {
        setError("নতুন password কমপক্ষে ৬ অক্ষরের হতে হবে।");
        return;
      }
      if (newPassword !== newPassword2) {
        setError("দুই জায়গায় একই password দিন।");
        return;
      }
      setBusy(true);
      try {
        await updatePassword(newPassword);
        setInfo("নতুন password বসানো হয়েছে। এখন এই password দিয়ে login থাকবেন।");
        onRecoveryDone?.();
        onDone?.();
      } catch {
        setError("Password বদলানো যায়নি। লিংকটির মেয়াদ শেষ হয়ে থাকতে পারে — আবার reset লিংক চান।");
      } finally {
        setBusy(false);
      }
    };
    return (
      <form className="auth-form" onSubmit={submitNewPassword}>
        <p className="page-note">নতুন password বসান।</p>
        <label>
          নতুন password *
          <input type="password" value={newPassword} required autoComplete="new-password"
            onChange={(e) => setNewPassword(e.target.value)} placeholder="নতুন password দিন" />
        </label>
        <label>
          আবার নতুন password *
          <input type="password" value={newPassword2} required autoComplete="new-password"
            onChange={(e) => setNewPassword2(e.target.value)} placeholder="আবার লিখুন" />
        </label>
        {error && <p className="form-error">{error}</p>}
        {info && <p className="form-info">{info}</p>}
        <button type="submit" className="checkout-btn" disabled={busy}>
          {busy ? "অপেক্ষা করুন..." : "নতুন password বসান"}
        </button>
      </form>
    );
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-tabs">
        <button
          type="button"
          className={mode === "login" ? "active" : ""}
          onClick={() => setMode("login")}
        >
          Login
        </button>
        <button
          type="button"
          className={mode === "signup" ? "active" : ""}
          onClick={() => setMode("signup")}
        >
          নতুন account
        </button>
      </div>

      {mode === "signup" && (
        <>
          <label>
            আপনার নাম *
            <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="নাম লিখুন" autoComplete="name" name="name" />
          </label>
          <label>
            মোবাইল নম্বর
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" inputMode="tel" autoComplete="tel" name="phone" />
          </label>
        </>
      )}
      <label>
        Email *
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" autoComplete="email" name="email" />
      </label>
      <label>
        Password *
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Password দিন"
          autoComplete={mode === "signup" ? "new-password" : "current-password"} name="password" />
      </label>

      {error && <p className="form-error">{error}</p>}
      {info && <p className="form-info">{info}</p>}

      <button type="submit" className="checkout-btn" disabled={busy}>
        {busy ? "অপেক্ষা করুন..." : mode === "login" ? "Login করুন" : "Account খুলুন"}
      </button>
      {mode === "login" && (
        <button type="button" className="text-btn" onClick={forgot}>
          Password ভুলে গেছেন?
        </button>
      )}
    </form>
  );
}
