import { useCallback, useEffect, useId, useRef, useState } from "react";
import Modal, { ModalActions } from "./Modal";
import FormField from "./FormField";
import CheckboxField from "./CheckboxField";
import CertificateDetails from "./CertificateDetails";
import { endSession } from "../hooks/useAuthToken";
import {
  certificatePdfUrl,
  deleteCertificate,
  editCertificate,
  issueCertificate,
  loadCertificate,
  openPdf,
  readApiError,
} from "../services/noDueCertificateApi";
import { formatAmount, toDateInputValue } from "../utils/format";

// The one dialog for a record's No Due Certificate, for an FD and a Loan alike. The button on the report row
// decides what it is for (`action`), and every action starts by loading the record from the server:
//
//   action "issue"    loading -> form             -> done
//   action "edit"     loading -> form             -> done     (the number stays the same)
//   action "delete"   loading -> confirmDelete    -> done     (the number is never used again)
//
// Loading first means Edit and Delete use the certificate number that is current now. If the report was out of
// date (a certificate appeared, or is gone), `done` says so in plain words and nothing is sent. The same happens
// when the server answers 409 (the certificate was changed meanwhile): the server's words and Close.
//
// The server is the single source of truth: it sends the words (`labels`) and the limits, and it judges every rule.
// This file only shows them, carries the staff member's input back and puts the server's field errors by their boxes.

const EMPTY_FORM = { closureDate: "", closureAmount: "", address: "", loanFullyRepaid: false };

// The words that differ between the issue form and the edit form.
const FORM_TEXT = {
  issue: { heading: "Issue certificate", submit: "Issue certificate" },
  edit: { heading: "Edit certificate", submit: "Save changes" },
};

const DONE_TITLES = {
  issued: "Certificate issued.",
  updated: "Certificate updated.",
  deleted: "Certificate deleted.",
};

// The result screens that are one plain sentence and Close: the report was out of date (the record has a certificate
// already, or has none), or the server refused the save/delete because the certificate was changed (409) or is
// simply gone (404, see CERTIFICATE_GONE_MESSAGE below) by someone else: either way its words are shown.
const PLAIN_SENTENCES = {
  exists: ({ certificateNo }) => `This record already has a certificate (${certificateNo}), so nothing was changed.`,
  none: () => "This record has no certificate now. Someone may have deleted it.",
  conflict: ({ message }) => message,
};

// The server's exact words (services/noDueCertificateService.js, requireCertificate) when ITS OWN check finds the
// certificate already gone at the moment of saving. A 404 with any other words means the record itself cannot be
// found, which is a different, still-recoverable problem and stays on the form/question as an ordinary error.
const CERTIFICATE_GONE_MESSAGE = "This record has no certificate now. Close this window and reload the report.";

// The amount as its box shows it. A missing amount (an old record) is an empty box, never the word "undefined".
const amountToInput = (amount) => (amount === null || amount === undefined ? "" : String(amount));

// The edit form starts with what is saved now: all three boxes, because all three are checked again when it is saved.
const editForm = (current) => ({
  ...EMPTY_FORM,
  closureDate: toDateInputValue(current.closureDate),
  closureAmount: amountToInput(current.closureAmount),
  address: current.address || "",
});

// What an issue sends. Only a loan has the "fully repaid" question: the server sends its words in `labels.confirmRepaid`.
const issueBody = (form, labels) => ({
  closureDate: form.closureDate,
  closureAmount: form.closureAmount,
  address: form.address,
  ...(labels.confirmRepaid ? { loanFullyRepaid: form.loanFullyRepaid } : {}),
});

function ProblemBanner({ problem }) {
  if (!problem) return null;
  return (
    <div className="form-alert" role="alert">
      <span>{problem.message}</span>
      {problem.status === 401 && (
        <button type="button" className="btn-quiet" onClick={endSession}>
          Sign in again
        </button>
      )}
    </div>
  );
}

// Which record a form is for, so the staff member sees it before saving (and, for a loan, before ticking that it is repaid).
function RecordLine({ view }) {
  const { labels, record } = view;
  const hasLoanAmount = record.loanAmount !== undefined && record.loanAmount !== null;
  return (
    <p className="dialog-intro">
      <strong>
        {labels.recordNumber} {record.number || "-"}
      </strong>
      {` · ${record.name || "-"}`}
      {hasLoanAmount && ` · Loan amount ₹${formatAmount(record.loanAmount)}`}
    </p>
  );
}

// The form for issue and for edit. Edit has the same three boxes as issue, and the number is shown, not asked.
function CertificateForm({ action, view, form, problem, busy, onChange, onSubmit, onClose }) {
  const formRef = useRef(null);
  const { labels, limits, current } = view;
  const fields = problem?.fields || {};
  const isEdit = action === "edit";
  const text = FORM_TEXT[action];

  // After a failed save, put the cursor on the first box that needs a correction.
  useEffect(() => {
    if (problem) formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [problem]);

  return (
    <form ref={formRef} className="dialog-form" onSubmit={onSubmit} noValidate>
      <h3 className="dialog-heading">{text.heading}</h3>
      <RecordLine view={view} />
      <p className="dialog-intro">
        {isEdit
          ? `Certificate number stays the same: ${current.certificateNo}. You can change the date, the amount and the address.`
          : "The certificate gets its number when you save."}
      </p>
      <ProblemBanner problem={problem} />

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
      {!isEdit && labels.confirmRepaid && (
        <CheckboxField
          label={labels.confirmRepaid}
          required
          checked={form.loanFullyRepaid}
          onChange={onChange("loanFullyRepaid")}
          error={fields.loanFullyRepaid}
        />
      )}

      <ModalActions>
        <button type="submit" disabled={busy}>
          {busy ? "Saving…" : text.submit}
        </button>
        <button type="button" className="btn-quiet" onClick={onClose} disabled={busy}>
          Close
        </button>
      </ModalActions>
    </form>
  );
}

// The question before a delete. "Keep certificate" has the focus, so pressing Enter by mistake changes nothing.
function DeleteQuestion({ view, problem, busy, onKeep, onDelete }) {
  const textId = useId();
  return (
    <>
      <h3 className="dialog-heading">Delete this certificate?</h3>
      <p className="dialog-intro" id={textId}>
        Use Delete only for a wrong entry. Number {view.current.certificateNo} will never be used again. This is
        recorded, but is not shown on any screen.
      </p>
      <ProblemBanner problem={problem} />
      <CertificateDetails view={view} />
      <ModalActions>
        <button type="button" data-autofocus="" aria-describedby={textId} onClick={onKeep} disabled={busy}>
          Keep certificate
        </button>
        <button type="button" className="btn-danger" onClick={onDelete} disabled={busy}>
          {busy ? "Deleting…" : "Delete certificate"}
        </button>
      </ModalActions>
    </>
  );
}

// What happened. A finished action shows its number (and the download, unless the certificate is gone);
// an out-of-date report, or a 409, shows a plain sentence. The box takes the focus, so a screen reader reads it.
function DoneStep({ result, onDownload, onClose }) {
  const { kind, certificateNo } = result;
  const title = DONE_TITLES[kind];

  return (
    <>
      {title ? (
        <div className="receipt-panel" role="status" tabIndex={-1} data-autofocus="">
          <div className="receipt-panel-info">
            <span>{title}</span>
            <strong>{certificateNo}</strong>
          </div>
          {kind !== "deleted" && (
            <div className="receipt-panel-actions">
              <button type="button" onClick={onDownload}>
                Download Certificate
              </button>
            </div>
          )}
        </div>
      ) : (
        <p className="form-note" role="status" tabIndex={-1} data-autofocus="">
          {PLAIN_SENTENCES[kind](result)}
        </p>
      )}
      <ModalActions>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </ModalActions>
    </>
  );
}

export default function NoDueCertificateDialog({ recordType, recordId, action = "issue", onChanged, onClose }) {
  const [step, setStep] = useState("loading"); // loading | loadFailed | form | confirmDelete | done
  const [view, setView] = useState(null); // what the server sent when the dialog opened
  const [form, setForm] = useState(EMPTY_FORM);
  const [problem, setProblem] = useState(null); // { status, message, fields } of the last failed call
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // what just happened, for the "done" step: { kind, certificateNo, message }

  // The report hands over a new `onChanged` every time it draws. Loading must not start again for that,
  // so the dialog keeps the latest one here and calls it from there.
  const latestOnChanged = useRef(onChanged);
  useEffect(() => {
    latestOnChanged.current = onChanged;
  });

  const load = useCallback(async () => {
    setStep("loading");
    setProblem(null);
    try {
      const loaded = await loadCertificate(recordType, recordId);
      const { current } = loaded;
      setView(loaded);

      // The server's answer wins over the button that was pressed, because the report may be out of date.
      // Issue needs a record without a certificate; Edit and Delete need one with a certificate.
      const reportIsOutOfDate = action === "issue" ? Boolean(current) : !current;
      if (reportIsOutOfDate) {
        setResult({ kind: current ? "exists" : "none", certificateNo: current?.certificateNo });
        setStep("done");
        latestOnChanged.current(loaded);
      } else if (action === "delete") {
        setStep("confirmDelete");
      } else {
        setForm(action === "edit" ? editForm(current) : { ...EMPTY_FORM, address: loaded.suggestedAddress || "" });
        setStep("form");
      }
    } catch (error) {
      setProblem(readApiError(error));
      setStep("loadFailed");
    }
  }, [recordType, recordId, action]);

  useEffect(() => {
    load();
  }, [load]);

  const changeField = (name) => (event) => {
    const { type, checked, value } = event.target;
    setForm((currentForm) => ({ ...currentForm, [name]: type === "checkbox" ? checked : value }));
  };

  // Locks the dialog while a request is out. A failure stays on screen, with what was typed.
  const guarded = async (request) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await request();
    } catch (error) {
      const failure = readApiError(error);
      const certificateGone = failure.status === 404 && failure.message === CERTIFICATE_GONE_MESSAGE;
      if (failure.status === 409 || certificateGone) {
        // The certificate was changed, or deleted outright, under this screen, so sending the same request again
        // would fail the same way. Show the server's words with Close only; opening Edit or Delete again reads
        // whatever is current.
        setResult({ kind: "conflict", message: failure.message });
        setStep("done");
      } else {
        setProblem(failure);
      }
    } finally {
      setBusy(false);
    }
  };

  // Every success ends here: tell the report (so its row changes), then show what happened.
  const finish = (updated, kind, certificateNo = updated.certificateNo) => {
    latestOnChanged.current(updated);
    setResult({ kind, certificateNo });
    setStep("done");
  };

  const issue = (event) => {
    event.preventDefault();
    guarded(async () => {
      const { view: updated, created } = await issueCertificate(recordType, recordId, issueBody(form, view.labels));
      finish(updated, created ? "issued" : "exists");
    });
  };

  const edit = (event) => {
    event.preventDefault();
    const { certificateNo } = view.current;
    guarded(async () => {
      const { closureDate, closureAmount, address } = form;
      finish(
        await editCertificate(recordType, recordId, { certificateNo, closureDate, closureAmount, address }),
        "updated"
      );
    });
  };

  const remove = () => {
    const { certificateNo } = view.current;
    guarded(async () => {
      finish(await deleteCertificate(recordType, recordId, certificateNo), "deleted", certificateNo);
    });
  };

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

      {step === "form" && (
        <CertificateForm
          action={action}
          view={view}
          form={form}
          problem={problem}
          busy={busy}
          onChange={changeField}
          onSubmit={action === "edit" ? edit : issue}
          onClose={onClose}
        />
      )}

      {step === "confirmDelete" && (
        <DeleteQuestion view={view} problem={problem} busy={busy} onKeep={onClose} onDelete={remove} />
      )}

      {step === "done" && (
        <DoneStep
          result={result}
          onDownload={() => openPdf(certificatePdfUrl(recordType, recordId))}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
