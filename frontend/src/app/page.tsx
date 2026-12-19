import { AuthModalProvider } from "@/components/auth/AuthModal";
import { FinLanding } from "@/components/landing/FinLanding";

export default function Home() {
  return (
    <AuthModalProvider>
      <FinLanding />
    </AuthModalProvider>
  );
}
