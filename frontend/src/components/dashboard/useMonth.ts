"use client";
import { useMemo, useState } from "react";

const MONTH_FMT = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" });

const toKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const parseKey = (k: string) => {
  const [y, m] = k.split("-").map(Number);
  return new Date(y, m - 1, 1);
};

/** Current-month state plus prev/next helpers. Clamped at this month. */
export function useMonth() {
  const today = useMemo(() => new Date(), []);
  const [key, setKey] = useState(toKey(today));
  const date = useMemo(() => parseKey(key), [key]);
  const label = useMemo(() => MONTH_FMT.format(date), [date]);

  const shift = (delta: number) => {
    const next = new Date(date);
    next.setMonth(next.getMonth() + delta);
    setKey(toKey(next));
  };

  return {
    key,
    label,
    date,
    isCurrent: key === toKey(today),
    prev: () => shift(-1),
    next: () => shift(1),
  };
}
