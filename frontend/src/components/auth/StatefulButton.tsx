"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";

export type ButtonState = "idle" | "loading" | "success" | "error";

type Props = {
  state: ButtonState;
  children: ReactNode;
  loadingLabel: string;
  successLabel: string;
  errorLabel?: string;
  type?: "button" | "submit";
  onClick?: () => void;
};

const swap = {
  initial: { y: 14, opacity: 0, filter: "blur(4px)" },
  animate: { y: 0, opacity: 1, filter: "blur(0px)" },
  exit: { y: -14, opacity: 0, filter: "blur(4px)" },
  transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] as const },
};

export function StatefulButton({ state, children, loadingLabel, successLabel, errorLabel = "Try again", type = "submit", onClick }: Props) {
  const busy = state === "loading" || state === "success";
  return (
    <div className="sbtn-wrap">
      <motion.button
        layout
        type={type}
        onClick={onClick}
        disabled={busy}
        aria-busy={state === "loading"}
        aria-live="polite"
        data-state={state}
        className="lg lg--primary sbtn"
        animate={state === "error" ? { x: [0, -10, 9, -6, 5, -2, 0] } : { x: 0 }}
        transition={{ layout: { type: "spring", stiffness: 420, damping: 34 }, x: { duration: 0.45 } }}
      >
        <span className="lg__refract" aria-hidden />
        <span className="lg__tint" aria-hidden />
        <span className="lg__shine" aria-hidden />
        {state === "loading" && <span className="sbtn__sweep" aria-hidden />}

        <span className="lg__content sbtn__content">
          <AnimatePresence mode="popLayout" initial={false}>
            {state === "idle" && (
              <motion.span key="idle" className="sbtn__row" {...swap}>
                {children}
                <svg viewBox="0 0 24 24" className="sbtn__arrow" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </motion.span>
            )}
            {state === "loading" && (
              <motion.span key="loading" className="sbtn__row" {...swap}>
                <svg viewBox="0 0 24 24" className="sbtn__spinner" aria-hidden>
                  <circle cx="12" cy="12" r="9" className="sbtn__track" />
                  <circle cx="12" cy="12" r="9" className="sbtn__arc" />
                </svg>
                {loadingLabel}
              </motion.span>
            )}
            {state === "success" && (
              <motion.span key="success" className="sbtn__row" {...swap}>
                <svg viewBox="0 0 24 24" className="sbtn__check" aria-hidden>
                  <motion.path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.45, delay: 0.12, ease: "easeOut" }}
                  />
                </svg>
                <span className="sr-only">{successLabel}</span>
              </motion.span>
            )}
            {state === "error" && (
              <motion.span key="error" className="sbtn__row" {...swap}>
                <svg viewBox="0 0 24 24" className="sbtn__x" aria-hidden><path d="M7 7l10 10M17 7L7 17" /></svg>
                {errorLabel}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </motion.button>
      <AnimatePresence>
        {state === "success" && (
          <motion.p key="ok" className="sbtn__caption" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {successLabel}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
