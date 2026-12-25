export default function AuditScannerModal({
  isOpen,
  currentStepIndex,
}: {
  isOpen: boolean;
  currentStepIndex: number;
}) {
  return isOpen ? (
    <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/75 text-white">
      {currentStepIndex ? "Downloading PDF… / ডাউনলোড হচ্ছে…" : "Preparing assessment PDF… / প্রতিবেদন প্রস্তুত হচ্ছে…"}
    </div>
  ) : null;
}
