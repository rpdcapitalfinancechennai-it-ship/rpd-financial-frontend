import { useId } from "react";
import { cancelledCertificatePdfUrl, openPdf } from "../services/noDueCertificateApi";
import { formatMoment } from "../utils/format";

// The cancelled certificates of one record, newest first. Each keeps a copy marked CANCELLED to download.
export default function CertificateHistory({ view, recordType, recordId }) {
  const headingId = useId();
  if (view.history.length === 0) return null;

  return (
    <section aria-labelledby={headingId}>
      <h3 className="dialog-heading" id={headingId}>
        Cancelled certificates ({view.history.length})
      </h3>
      <ul className="cert-history">
        {[...view.history].reverse().map((entry) => (
          <li key={entry.index}>
            <strong>{entry.certificateNo}</strong>
            <span>
              Cancelled on {formatMoment(entry.cancelledAt)}
              {entry.cancelledBy ? ` by ${entry.cancelledBy}` : ""}
            </span>
            <span>Reason: {entry.cancelReason}</span>
            {entry.replacedBy && <span>Replaced by {entry.replacedBy}</span>}
            <button
              type="button"
              className="btn-quiet"
              onClick={() => openPdf(cancelledCertificatePdfUrl(recordType, recordId, entry.index))}
            >
              Download cancelled copy
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
