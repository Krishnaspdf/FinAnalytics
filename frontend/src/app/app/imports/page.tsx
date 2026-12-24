import { FileSpreadsheet } from "lucide-react";
import { ComingSoon } from "@/components/dashboard/ComingSoon";

export default function ImportsPage() {
  return (
    <ComingSoon
      title="Statement imports"
      description="Drop a PDF, CSV or Excel statement. Preview, map columns, skip duplicates, then save — nothing persists until you confirm."
      icon={<FileSpreadsheet size={22} />}
      bullets={[
        "Text-based PDFs (HDFC, ICICI, SBI, Axis, Kotak), CSV, and .xlsx / .xls.",
        "Column mapper for unfamiliar layouts; invalid rows are surfaced, not silently dropped.",
        "Duplicate detection against your existing ledger and within the same file.",
        "Uploaded files are discarded after parsing; previews live in Redis for 30 minutes.",
      ]}
    />
  );
}
