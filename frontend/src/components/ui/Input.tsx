import { InputHTMLAttributes, SelectHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/cn";

const base =
  "w-full h-10 px-3 rounded-md bg-raised border border-border text-ink text-sm placeholder:text-muted/60 focus:border-teal transition-colors";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn(base, className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cn(base, "appearance-none pr-8", className)} {...rest}>
        {children}
      </select>
    );
  },
);

export function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("grid gap-1.5 text-[11px] font-medium text-muted uppercase tracking-wider", className)}>
      {children}
    </label>
  );
}
