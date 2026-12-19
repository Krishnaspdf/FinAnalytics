"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, EyeOff, Lock, Mail, UserRound, X } from "lucide-react";
import {
  createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
  type FormEvent, type KeyboardEvent, type ReactNode,
} from "react";
import { AuthError, currentUser, login, signup, type User } from "@/lib/auth";
import { StatefulButton, type ButtonState } from "./StatefulButton";
import "./auth.css";

export type AuthMode = "login" | "signup";
type Ctx = { open: (mode?: AuthMode) => void; user: User | null };

const AuthModalContext = createContext<Ctx>({ open: () => undefined, user: null });
export const useAuthModal = () => useContext(AuthModalContext);

/**
 * Owns the sign-in / sign-up modal for any page underneath it.
 * Dispatches `fa:scroll-lock` so smooth-scroll owners can pause while it's open.
 */
export function AuthModalProvider({ children, initialMode = "login", startOpen = false }: { children: ReactNode; initialMode?: AuthMode; startOpen?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setOpen] = useState(startOpen);
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    currentUser()
      .then((me) => {
        setUser(me);
        if (me && startOpen) router.replace("/app");
      })
      .catch(() => undefined);
  }, [router, startOpen]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("fa:scroll-lock", { detail: isOpen }));
    document.documentElement.style.overflow = isOpen ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [isOpen]);

  const open = useCallback((next: AuthMode = "login") => {
    if (user) { router.push("/app"); return; }
    setMode(next);
    setOpen(true);
  }, [user, router]);

  const close = useCallback(() => {
    setOpen(false);
    if (pathname === "/login") router.replace("/", { scroll: false });
  }, [pathname, router]);

  const value = useMemo(() => ({ open, user }), [open, user]);
  return (
    <AuthModalContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {isOpen && <AuthDialog key="auth" mode={mode} setMode={setMode} onClose={close} onAuthed={setUser} />}
      </AnimatePresence>
    </AuthModalContext.Provider>
  );
}

/* ============================================================ */

type Errors = Partial<Record<"name" | "email" | "password" | "form", string>>;

const COPY = {
  login: {
    title: "Welcome back",
    sub: "Sign in to see where your money went.",
    cta: "Sign in", loading: "Signing you in…", success: "Welcome back. Opening your dashboard…",
  },
  signup: {
    title: "Create your account",
    sub: "Takes twenty seconds. No bank linking, no card.",
    cta: "Create account", loading: "Creating your account…", success: "You're in. Setting up your dashboard…",
  },
} as const;

function strength(pw: string) {
  if (!pw) return { score: 0, label: "" };
  if (pw.length < 8) return { score: 1, label: "Too short" };
  let s = 1;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return { score: s, label: ["", "Weak", "Okay", "Strong", "Excellent"][s] };
}

function validate(mode: AuthMode, name: string, email: string, password: string): Errors {
  const e: Errors = {};
  if (mode === "signup" && !name.trim()) e.name = "Tell us what to call you.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "That doesn't look like an email address.";
  if (mode === "signup" && password.length < 8) e.password = "Use at least 8 characters.";
  if (mode === "login" && !password) e.password = "Enter your password.";
  return e;
}

function AuthDialog({ mode, setMode, onClose, onAuthed }: { mode: AuthMode; setMode: (m: AuthMode) => void; onClose: () => void; onAuthed: (u: User) => void }) {
  const router = useRouter();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [errorCode, setErrorCode] = useState<string | undefined>();
  const [btn, setBtn] = useState<ButtonState>("idle");
  const copy = COPY[mode];
  const pw = strength(password);
  const busy = btn === "loading" || btn === "success";

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      dialogRef.current?.querySelector<HTMLInputElement>(mode === "signup" ? "input[name=name]" : "input[name=email]")?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [mode]);

  useEffect(() => {
    if (btn !== "error") return;
    const t = setTimeout(() => setBtn("idle"), 1600);
    return () => clearTimeout(t);
  }, [btn]);

  const switchMode = (next: AuthMode) => {
    if (busy || next === mode) return;
    setErrors({}); setErrorCode(undefined); setBtn("idle");
    setMode(next);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local = validate(mode, name, email, password);
    setErrorCode(undefined);
    if (Object.keys(local).length) { setErrors(local); setBtn("error"); return; }
    setErrors({});
    setBtn("loading");
    try {
      const user = mode === "signup" ? await signup(name, email, password) : await login(email, password);
      setBtn("success");
      onAuthed(user);
      setTimeout(() => router.push("/app"), 1100);
    } catch (err) {
      const ae = err instanceof AuthError ? err : new AuthError("Something went wrong. Try again.", 0);
      const field = ae.field as keyof Errors | undefined;
      setErrors(field && field !== "form" ? { [field]: ae.message } : { form: ae.message });
      setErrorCode(ae.code);
      setBtn("error");
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape" && !busy) { e.stopPropagation(); onClose(); return; }
    if (e.key !== "Tab" || !dialogRef.current) return;
    const items = dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input, [href]");
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  const clearField = (f: keyof Errors) => errors[f] && setErrors((prev) => ({ ...prev, [f]: undefined, form: undefined }));

  return (
    <motion.div
      className="am-backdrop"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}
    >
      <motion.div
        ref={dialogRef}
        role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="am"
        onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: 40, scale: 0.94, filter: "blur(14px)" }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: 24, scale: 0.97, filter: "blur(10px)" }}
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
      >
        <div className="am__aurora" aria-hidden><i /><i /><i /></div>
        <div className="am__grain" aria-hidden />

        <button type="button" className="am__close" onClick={onClose} disabled={busy} aria-label="Close">
          <X size={16} />
        </button>

        <div className="am__brand">
          <span className="am__icon"><Image src="/icon.png" alt="" width={40} height={44} priority /></span>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 8, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}
            transition={{ duration: 0.25 }}
            className="am__heading"
          >
            <h2 id={titleId}>{copy.title}</h2>
            <p>{copy.sub}</p>
          </motion.div>
        </AnimatePresence>

        <div className="am__tabs" role="tablist" aria-label="Account">
          {(["login", "signup"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className="am__tab" onClick={() => switchMode(m)}>
              {mode === m && <motion.span layoutId="am-pill" className="am__pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span>{m === "login" ? "Sign in" : "Create account"}</span>
            </button>
          ))}
        </div>

        <form className="am__form" onSubmit={submit} noValidate>
          <AnimatePresence initial={false}>
            {mode === "signup" && (
              <motion.div
                key="name"
                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                style={{ overflow: "hidden" }}
              >
                <Field
                  name="name" label="Full name" icon={<UserRound size={17} />} autoComplete="name"
                  value={name} error={errors.name} disabled={busy}
                  onChange={(v) => { setName(v); clearField("name"); }}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <Field
            name="email" type="email" label="Email address" icon={<Mail size={17} />} autoComplete="email" inputMode="email"
            value={email} error={errors.email} disabled={busy}
            onChange={(v) => { setEmail(v); clearField("email"); }}
          />

          <Field
            name="password" type={showPw ? "text" : "password"} label="Password" icon={<Lock size={17} />}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password} error={errors.password} disabled={busy}
            onChange={(v) => { setPassword(v); clearField("password"); }}
            onKeyUp={(e) => setCapsOn(e.getModifierState("CapsLock"))}
            trailing={
              <button type="button" className="am__eye" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? "Hide password" : "Show password"}>
                {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            }
          />

          <AnimatePresence initial={false}>
            {(mode === "signup" && password) || capsOn ? (
              <motion.div
                key="pwmeta" className="am__pwmeta"
                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              >
                {mode === "signup" && password && (
                  <div className="am__strength" data-score={pw.score}>
                    <div className="am__bars">{[1, 2, 3, 4].map((i) => <i key={i} className={i <= pw.score ? "on" : ""} />)}</div>
                    <span>{pw.label}</span>
                  </div>
                )}
                {capsOn && <span className="am__caps">Caps Lock is on</span>}
              </motion.div>
            ) : null}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {errors.form && (
              <motion.div
                key="form-error" role="alert" className="am__banner"
                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              >
                <span>{errors.form}</span>
              </motion.div>
            )}
          </AnimatePresence>
          {errorCode === "email_taken" && (
            <button type="button" className="am__inline-link" onClick={() => switchMode("login")}>Sign in with this email instead →</button>
          )}

          <StatefulButton state={btn} loadingLabel={copy.loading} successLabel={copy.success} errorLabel={errors.form || errors.email || errors.password || errors.name ? "Check the details" : "Try again"}>
            {copy.cta}
          </StatefulButton>
        </form>

        <p className="am__switch">
          {mode === "login" ? "New to FinAnalytics?" : "Already have an account?"}{" "}
          <button type="button" onClick={() => switchMode(mode === "login" ? "signup" : "login")}>
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </p>
        <p className="am__fine"><Lock size={11} /> Your password is hashed and stored with care.</p>
      </motion.div>
    </motion.div>
  );
}

type FieldProps = {
  name: string; label: string; icon: ReactNode; value: string; onChange: (v: string) => void;
  type?: string; autoComplete?: string; inputMode?: "email"; error?: string; disabled?: boolean;
  trailing?: ReactNode; onKeyUp?: (e: KeyboardEvent<HTMLInputElement>) => void;
};

function Field({ name, label, icon, value, onChange, type = "text", autoComplete, inputMode, error, disabled, trailing, onKeyUp }: FieldProps) {
  const id = useId();
  return (
    <div className="am__field" data-invalid={error ? "" : undefined} data-filled={value ? "" : undefined}>
      <div className="am__control">
        <span className="am__ficon" aria-hidden>{icon}</span>
        <input
          id={id} name={name} type={type} placeholder=" " value={value} autoComplete={autoComplete} inputMode={inputMode}
          disabled={disabled} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.value)} onKeyUp={onKeyUp}
          spellCheck={false} autoCapitalize={name === "name" ? "words" : "none"}
        />
        <label htmlFor={id}>{label}</label>
        {trailing}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            key="err" id={`${id}-err`} className="am__err"
            initial={{ height: 0, opacity: 0, y: -4 }} animate={{ height: "auto", opacity: 1, y: 0 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
