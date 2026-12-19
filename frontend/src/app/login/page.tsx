import { AuthModalProvider } from "@/components/auth/AuthModal";
import { FinLanding } from "@/components/landing/FinLanding";

// /login and /login?mode=signup open the auth modal over the landing film.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string | string[] }> }) {
  const { mode } = await searchParams;
  return (
    <AuthModalProvider startOpen initialMode={mode === "signup" ? "signup" : "login"}>
      <FinLanding />
    </AuthModalProvider>
  );
}
