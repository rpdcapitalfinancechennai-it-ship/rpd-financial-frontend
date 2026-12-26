import { formatAmount, formatDay, formatMoment } from "../utils/format";

// The active certificate as a list of facts. The words come from the server (`view.labels`),
// so an FD and a Loan each read correctly without this file knowing which is which.
export default function CertificateDetails({ view }) {
  const { labels, record, current } = view;

  return (
    <dl className="cert-details">
      <dt>{labels.recordNumber}</dt>
      <dd>{record.number || "-"}</dd>
      <dt>Name</dt>
      <dd>{record.name || "-"}</dd>
      <dt>Certificate No</dt>
      <dd>{current.certificateNo}</dd>
      <dt>{labels.date}</dt>
      <dd>{formatDay(current.closureDate)}</dd>
      <dt>{labels.amount}</dt>
      <dd>{formatAmount(current.closureAmount)}</dd>
      <dt>{labels.address}</dt>
      <dd>{current.address || "-"}</dd>
      <dt>Issued on</dt>
      <dd>{formatMoment(current.issuedAt)}</dd>
      {current.reissuedFrom && (
        <>
          <dt>Replaces</dt>
          <dd>{current.reissuedFrom}</dd>
        </>
      )}
    </dl>
  );
}
