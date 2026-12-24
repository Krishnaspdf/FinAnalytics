import { ShieldCheck } from "lucide-react";
import { ComingSoon } from "@/components/dashboard/ComingSoon";

export default function ReviewPage() {
  return (
    <ComingSoon
      title="Activity review"
      description="Prompts for unusually large or repetitive activity, compared against your own history — not generic thresholds."
      icon={<ShieldCheck size={22} />}
      bullets={[
        "Only flags clear outliers; a big salary or rent won't trigger on size alone.",
        "Explains why in plain language and cites the compared activity.",
        "Trust a payee or mark activity as recurring to teach the review loop.",
        "Never labels anything as fraud; it's always a review prompt, never a block.",
      ]}
    />
  );
}
