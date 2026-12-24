import { Receipt } from "lucide-react";
import { ComingSoon } from "@/components/dashboard/ComingSoon";

export default function TransactionsPage() {
  return (
    <ComingSoon
      title="Transactions"
      description="A searchable, filterable ledger of every transaction you've entered or imported, with inline edit and delete."
      icon={<Receipt size={22} />}
      bullets={[
        "Manual entry: date, description, amount, direction, category, optional notes.",
        "Search, category and date filters; sort by date, amount or payee.",
        "Inline edit and delete with a confirmation step; bulk delete is a Pro feature.",
        "INR-first — amounts stored exactly in paise, no float drift.",
      ]}
    />
  );
}
