import { useCallback, useEffect, useRef, useState } from "react";
import Modal, { ModalActions } from "./Modal";
import FormField from "./FormField";
import CertificateDetails from "./CertificateDetails";
import CertificateHistory from "./CertificateHistory";
import {
  cancelCertificate,
  cancelledCertificatePdfUrl,
  certificatePdfUrl,
  issueCertificate,
  loadCertificate,
  openPdf,
  readApiError,
  reissueCertificate,
} from "../services/noDueCertificateApi";
import { toDateInputValue } from "../utils/format";

// The one dialog for a record's No Due Certificate, for an FD and a Loan alike:
//
//   no certificate --Issue--> active --Correct and reissue--> active (new number, old one kept in history)
//                              active --Cancel--> no certificate (old one kept in history)
//
// The server is the single source of truth: it sends the words (`labels`), the limits and the rules' answers.
// This file only shows them and carries the staff member's input back.

const EMPTY_FORM = { closureDate: "", closureAmount: "", address: "", reason: "" };

// The boxes that must not be empty before a save is sent. The server still checks everything else.
const REQUIRED = {
  issue: ["closureDate", "closureAmount"],
  reissue: ["closureDate", "closureAmount", "reason"],
  cancel: ["reason"],
};

const FIX_FIELDS_MESSAGE = "Please correct the highlighted fields.";

const DONE_TITLES = {
  issued: "Certificate issued",
  reissued: "New certificate issued",
  cancelled: "Certificate cancelled",
};

function ProblemBanner({ problem, onShowLatest }) {
  if (!problem) return null;
  return (
    <div className="form-alert" role="alert">
      <span>{problem.message}</span>
      {problem.status === 409 && onShowLatest && (
        <button type="button" className="btn-quiet" onClick={onShowLatest}>
          Show latest
        </button>
      )}
    </div>
  );
}

// The form for issue, reissue and cancel. Which boxes show depends on `showDetails` and `showReason`.
function CertificateForm({
  view,
  form,
  problem,
  busy,
  onChange,
  onSubmit,
  onBack,
  onShowLatest,
  heading,
  intro,
  showDetails,
  showReason,
  submitLabel,
  busyLabel,
  backLabel,
  danger,
}) {
  const formRef = useRef(null);
  const { labels, limits } = view;
  const fields = problem?.fields || {};

  // After a failed save, put the cursor on the first box that needs a correction.
  useEffect(() => {
    if (problem) formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [problem]);

  return (
    <form ref={formRef} className="dialog-form" onSubmit={onSubmit} noValidate>
      <h3 className="dialog-heading">{heading}</h3>
      {intro && <p className="dialog-intro">{intro}</p>}
      <ProblemBanner problem={problem} onShowLatest={onShowLatest} />

      {showDetails && (
        <>
          <FormField
            label={labels.date}
            type="date"
            required
            autoFocus
            value={form.closureDate}
            onChange={onChange("closureDate")}
            error={fields.closureDate}
          />
          <FormField
            label={labels.amount}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            required
            value={form.closureAmount}
            onChange={onChange("closureAmount")}
            error={fields.closureAmount}
          />
          <FormField
            label={labels.address}
            as="textarea"
            rows={2}
            maxLength={limits.addressMax}
            hint="Optional. Printed on the certificate."
            value={form.address}
            onChange={onChange("address")}
            error={fields.address}
          />
        </>
      )}

      {showReason && (
        <FormField
          label="Reason"
          as="textarea"
          rows={3}
          required
          autoFocus={!showDetails}
          maxLength={limits.reasonMax}
          hint={`At least ${limits.reasonMin} characters. It is kept in the history.`}
          value={form.reason}
          onChange={onChange("reason")}
          error={fields.reason}
        />
      )}

      <ModalActions>
        <button type="submit" className={danger ? "btn-danger" : undefined} disabled={busy}>
          {busy ? busyLabel : submitLabel}
        </button>
        <button type="button" className="btn-quiet" onClick={onBack} disabled={busy}>
          {backLabel}
        </button>
      </ModalActions>
    </form>
  );
}

export default function NoDueCertificateDialog({ recordType, recordId, onChanged, onClose }) {
  const [step, setStep] = useState("loading"); // loading | loadFailed | issue | manage | reissue | cancel | done
  const [view, setView] = useState(null); // what the server sent last
  const [form, setForm] = useState(EMPTY_FORM);
  const [problem, setProblem] = useState(null); // { status, message, fields } of the last failed action
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // what just happened, for the "done" step
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setStep("loading");
    setProblem(null);
    try {
      const loaded = await loadCertificate(recordType, recordId);
      setView(loaded);
      setForm({ ...EMPTY_FORM, address: loaded.suggestedAddress || "" });
      setStep(loaded.current ? "manage" : "issue");
      return loaded;
    } catch (error) {
      setProblem(readApiError(error));
      setStep("loadFailed");
      return null;
    }
  }, [recordType, recordId]);

  useEffect(() => {
    load();
  }, [load]);

  // The certificate changed under us (someone else was faster): read it again and tell the report.
  const showLatest = async () => {
    setNotice("");
    const loaded = await load();
    if (loaded) onChanged(loaded);
  };

  const changeField = (name) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const missingFields = (kind) => {
    const names = { closureDate: view.labels.date, closureAmount: view.labels.amount, reason: "Reason" };
    const fields = {};
    REQUIRED[kind].forEach((name) => {
      if (!form[name].trim()) fields[name] = `${names[name]} is required.`;
    });
    return Object.keys(fields).length > 0 ? { status: 400, message: FIX_FIELDS_MESSAGE, fields } : null;
  };

  // Every successful action ends here: keep what the server says, tell the report, show the result.
  const finish = (updated, outcome) => {
    setView(updated);
    onChanged(updated);
    if (outcome) {
      setResult(outcome);
      setStep("done");
    } else {
      setNotice("This record already had a certificate, so nothing was changed. Here it is.");
      setStep("manage");
    }
  };

  const submit = (kind) => async (event) => {
    event.preventDefault();
    if (busy) return;
    const missing = missingFields(kind);
    if (missing) {
      setProblem(missing);
      return;
    }

    const certificateNo = view.current?.certificateNo;
    const { closureDate, closureAmount, address, reason } = form;
    setBusy(true);
    setProblem(null);
    try {
      if (kind === "issue") {
        const { view: updated, created } = await issueCertificate(recordType, recordId, {
          closureDate,
          closureAmount,
          address,
        });
        finish(updated, created ? { kind: "issued", certificateNo: updated.certificateNo } : null);
      } else if (kind === "reissue") {
        const updated = await reissueCertificate(recordType, recordId, {
          certificateNo,
          reason,
          closureDate,
          closureAmount,
          address,
        });
        finish(updated, { kind: "reissued", certificateNo: updated.certificateNo, replaced: certificateNo });
      } else {
        const updated = await cancelCertificate(recordType, recordId, { certificateNo, reason });
        finish(updated, { kind: "cancelled", certificateNo, copyIndex: updated.history.length - 1 });
      }
    } catch (error) {
      setProblem(readApiError(error));
    } finally {
      setBusy(false);
    }
  };

  const goTo = (nextStep, nextForm = EMPTY_FORM) => {
    setForm(nextForm);
    setProblem(null);
    setNotice("");
    setStep(nextStep);
  };

  const startIssue = () => goTo("issue", { ...EMPTY_FORM, address: view.suggestedAddress || "" });
  const startCancel = () => goTo("cancel");
  const startReissue = () => {
    const { closureDate, closureAmount, address } = view.current;
    goTo("reissue", {
      closureDate: toDateInputValue(closureDate),
      closureAmount: String(closureAmount),
      address: address || "",
      reason: "",
    });
  };

  const current = view?.current;
  const formProps = { view, form, problem, busy, onChange: changeField, onShowLatest: showLatest };

  return (
    <Modal title={view?.labels.title || "No Due Certificate"} onClose={onClose} busy={busy} focusKey={step}>
      {step === "loading" && <p role="status">Loading…</p>}

      {step === "loadFailed" && (
        <>
          <ProblemBanner problem={problem} />
          <ModalActions>
            <button type="button" onClick={() => load()}>
              Try again
            </button>
            <button type="button" className="btn-quiet" onClick={onClose}>
              Close
            </button>
          </ModalActions>
        </>
      )}

      {step === "issue" && (
        <CertificateForm
          {...formProps}
          onSubmit={submit("issue")}
          onBack={onClose}
          heading="Issue certificate"
          intro="The certificate gets its number when you save."
          showDetails
          submitLabel="Issue certificate"
          busyLabel="Saving…"
          backLabel="Close"
        />
      )}

      {step === "manage" && current && (
        <>
          {notice && (
            <p className="form-note" role="status">
              {notice}
            </p>
          )}
          <h3 className="dialog-heading">Current certificate</h3>
          <CertificateDetails view={view} />
          <CertificateHistory view={view} recordType={recordType} recordId={recordId} />
          <ModalActions>
            <button type="button" onClick={() => openPdf(certificatePdfUrl(recordType, recordId))}>
              Download certificate
            </button>
            <button type="button" className="btn-quiet" onClick={startReissue}>
              Correct and reissue
            </button>
            <button type="button" className="btn-danger" onClick={startCancel}>
              Cancel certificate
            </button>
          </ModalActions>
        </>
      )}

      {step === "reissue" && current && (
        <CertificateForm
          {...formProps}
          onSubmit={submit("reissue")}
          onBack={() => goTo("manage")}
          heading="Correct and reissue"
          intro={`Certificate ${current.certificateNo} will be cancelled and kept in the history. A new certificate with a new number is issued with the details below.`}
          showDetails
          showReason
          submitLabel="Cancel old and issue new"
          busyLabel="Saving…"
          backLabel="Back"
        />
      )}

      {step === "cancel" && current && (
        <CertificateForm
          {...formProps}
          onSubmit={submit("cancel")}
          onBack={() => goTo("manage")}
          heading="Cancel certificate"
          intro={`Certificate ${current.certificateNo} will be cancelled and kept in the history. This record will have no certificate until you issue a new one.`}
          showReason
          submitLabel="Cancel certificate"
          busyLabel="Cancelling…"
          backLabel="Back"
          danger
        />
      )}

      {step === "done" && result && (
        <>
          <div className="receipt-panel" role="status" tabIndex={-1} data-autofocus="">
            <div className="receipt-panel-info">
              <span>{DONE_TITLES[result.kind]}</span>
              <strong>{result.certificateNo}</strong>
            </div>
            <div className="receipt-panel-actions">
              {result.kind === "cancelled" ? (
                <button
                  type="button"
                  onClick={() => openPdf(cancelledCertificatePdfUrl(recordType, recordId, result.copyIndex))}
                >
                  Download cancelled copy
                </button>
              ) : (
                <button type="button" onClick={() => openPdf(certificatePdfUrl(recordType, recordId))}>
                  Download certificate
                </button>
              )}
            </div>
          </div>
          {result.kind === "reissued" && (
            <p className="dialog-intro">Certificate {result.replaced} is cancelled. It stays in the history.</p>
          )}
          {result.kind === "cancelled" && (
            <p className="dialog-intro">This record has no certificate now. You can issue a new one.</p>
          )}
          <ModalActions>
            {result.kind === "cancelled" && (
              <button type="button" className="btn-quiet" onClick={startIssue}>
                Issue a new certificate
              </button>
            )}
            <button type="button" onClick={onClose}>
              Close
            </button>
          </ModalActions>
        </>
      )}
    </Modal>
  );
}
