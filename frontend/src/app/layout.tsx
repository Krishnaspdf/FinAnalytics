import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FinAnalytics",
  description: "Your personal finance, made clearer.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
