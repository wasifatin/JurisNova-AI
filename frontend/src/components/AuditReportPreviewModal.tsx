import { useUiText } from "@/lib/uiText";
import { useEffect, useState } from "react";
import { fetchAuditPdf, ReportTemplate } from "@/lib/exportAuditPdf";

interface Props {
  report: ReportTemplate | null;
  isOpen: boolean;
  onClose: () => void;
  onDownload: (item: ReportTemplate) => void;
}
export default function AuditReportPreviewModal({ report, isOpen, onClose, onDownload }: Props) {
  const ui = useUiText();

  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    setUrl("");
    setError(false);
    if (!isOpen || !report) return;
    let active = true;
    let objectUrl = "";
    fetchAuditPdf(report)
      .then((pdf) => {
        if (active) {
          objectUrl = URL.createObjectURL(pdf);
          setUrl(objectUrl);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [report, isOpen]);
  if (!isOpen || !report) return null;
  return (
    <dialog
      open
      aria-label={report.title}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      className="fixed inset-0 z-50 m-auto w-[94vw] max-w-5xl rounded-xl p-4 bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xl"
    >
      <div className="flex flex-wrap justify-between gap-3 py-3">
        <strong>{report.title}</strong>
        <button disabled={!url} onClick={() => onDownload(report)}>
          {ui("Download PDF")}
        </button>
        <button autoFocus onClick={onClose}>
          {ui("Close")}
        </button>
      </div>
      {url ? (
        <iframe title={report.title} src={url} className="h-[75vh] w-full" />
      ) : (
        <p role="status">{error ? "Preview unavailable" : "Loading PDF…"}</p>
      )}
    </dialog>
  );
}
