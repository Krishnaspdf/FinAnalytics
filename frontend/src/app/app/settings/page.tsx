import { Settings } from "lucide-react";
import { ComingSoon } from "@/components/dashboard/ComingSoon";

export default function SettingsPage() {
  return (
    <ComingSoon
      title="Settings"
      description="Account controls, saved categorisation rules, trusted payees, and data export."
      icon={<Settings size={22} />}
      bullets={[
        "Change your name, email and password; sign out of other sessions.",
        "Export your full ledger to CSV any time — your data stays yours.",
        "Delete your account and everything tied to it.",
        "Manage saved category rules and trusted/recurring payees.",
      ]}
    />
  );
}
