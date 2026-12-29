// Guard test: the old "cancel and reissue" version of the No Due Certificate is gone, and must not come back.
// The certificate is an internal slip with three actions only: Issue, Edit and Delete.
//
// This is the one file in src that names the removed features (in REMOVED below), so a search for those words
// finds them here and in no other file of the certificate screen.
import fs from "fs";
import path from "path";
import axios from "axios";
import NoDueCertificateDialog from "./NoDueCertificateDialog";
import Report from "../pages/Report";
import * as certificateApi from "../services/noDueCertificateApi";
import {
  apiError,
  buttonByText,
  certificateView,
  checkboxByLabel,
  cleanup,
  click,
  dialog,
  failOnConsoleProblems,
  fieldByLabel,
  issuedCertificate,
  render,
  settle,
  type,
} from "../testUtils";

jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }));

const REMOVED = /cancel|reissue|reason|history|show latest|replaces|replaced by/i;
const POP_UPS = /\b(alert|confirm|prompt)\s*\(/;
const REMOVED_ADDRESS = /\/(cancel|reissue|history)\b/;

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear();
  window.open = jest.fn();
  window.confirm = jest.fn();
  window.alert = jest.fn();
});
afterEach(() => {
  cleanup();
  expect(window.confirm).not.toHaveBeenCalled();
  expect(window.alert).not.toHaveBeenCalled();
});
failOnConsoleProblems();

describe("removed features: the guard itself", () => {
  it("catches the words of the old screen", () => {
    ["Cancel certificate", "Reissue", "Reason", "Show latest", "Cancelled certificates (1)", "Replaced by RPD/FD/NDC/1005", "History"].forEach(
      (words) => expect(words).toMatch(REMOVED)
    );
    ["Issue certificate", "Delete certificate", "Keep certificate", "Close", "Save changes"].forEach((words) =>
      expect(words).not.toMatch(REMOVED)
    );
  });
});

describe("removed features: the code", () => {
  const src = path.resolve(__dirname, "..");
  const read = (file) => fs.readFileSync(path.join(src, file), "utf8");
  // The lines of a file that match, as "file:line: text" (so a failing test says where).
  const linesMatching = (file, pattern) =>
    read(file)
      .split("\n")
      .map((line, index) => ({ at: `${file}:${index + 1}`, line: line.trim() }))
      .filter(({ line }) => pattern.test(line))
      .map(({ at, line }) => `${at}: ${line}`);

  // Every file of the certificate screen, and the shared ones the change touched.
  const SCREEN_FILES = [
    "components/NoDueCertificateDialog.js",
    "components/CertificateDetails.js",
    "components/CheckboxField.js",
    "services/noDueCertificateApi.js",
    "pages/Report.js",
    "hooks/useAuthToken.js",
    "components/Header.js",
  ];
  // The certificate files never use a browser pop-up. (Report.js has its own older alerts for the report search.)
  const POP_UP_FREE_FILES = SCREEN_FILES.filter((file) => !file.endsWith("Report.js"));

  it.each(POP_UP_FREE_FILES)("%s never calls alert(), confirm() or prompt()", (file) => {
    expect(linesMatching(file, POP_UPS)).toEqual([]);
  });

  it("has no history list component, and no style for one", () => {
    expect(fs.existsSync(path.join(src, "components/CertificateHistory.js"))).toBe(false);
    expect(read("App.css")).not.toMatch(/cert-history/);
  });

  it("no longer offers the calls of the removed features", () => {
    ["cancelCertificate", "reissueCertificate", "cancelledCertificatePdfUrl"].forEach((name) =>
      expect(certificateApi).not.toHaveProperty(name)
    );
    ["loadCertificate", "issueCertificate", "editCertificate", "deleteCertificate", "certificatePdfUrl", "openPdf", "readApiError"].forEach(
      (name) => expect(certificateApi).toHaveProperty(name)
    );
  });

  it("has no word of a removed feature in the redesign document", () => {
    const doc = fs.readFileSync(path.resolve(src, "..", "docs/redesign-proposal.md"), "utf8");
    expect(doc).not.toMatch(/cancel|reissue|show latest|history/i);
  });
});

describe("removed features: the screen", () => {
  const fdWithout = certificateView();
  const fdWith = certificateView({ certificate: issuedCertificate("RPD/FD/NDC/1005") });
  const loanWithout = certificateView({ type: "LOAN" });
  const loanWith = certificateView({ type: "LOAN", certificate: issuedCertificate("RPD/L/NDC/1002") });

  // A legacy record may still carry the old fields; the screen must not show them.
  const withLegacyData = (view) => ({
    ...view,
    history: [{ index: 0, certificateNo: "RPD/FD/NDC/1004", cancelReason: "Wrong amount", cancelledBy: "staff@example.com" }],
    current: view.current && { ...view.current, reissuedFrom: "RPD/FD/NDC/1004" },
    limits: { ...view.limits, reasonMin: 5, reasonMax: 200 },
  });

  const open = async (view, action, recordType = "FD") => {
    axios.get.mockResolvedValue({ data: view });
    render(<NoDueCertificateDialog recordType={recordType} recordId="rec1" action={action} onChanged={() => {}} onClose={() => {}} />);
    await settle();
  };
  const press = async (name) => {
    click(buttonByText(name, dialog()));
    await settle();
  };
  const fill = (view) => {
    type(fieldByLabel(view.labels.date), "2026-12-05");
    type(fieldByLabel(view.labels.amount), "115000");
  };

  // Each step the dialog can be in, reached the way a person reaches it.
  const STEPS = [
    ["loading", async () => {
      axios.get.mockReturnValue(new Promise(() => {}));
      render(<NoDueCertificateDialog recordType="FD" recordId="rec1" onChanged={() => {}} onClose={() => {}} />);
      await settle();
    }],
    ["load failed", async () => {
      axios.get.mockRejectedValue(apiError(500, { error: "Something went wrong. Please try again." }));
      render(<NoDueCertificateDialog recordType="FD" recordId="rec1" onChanged={() => {}} onClose={() => {}} />);
      await settle();
    }],
    ["issue form, FD", () => open(fdWithout, "issue")],
    ["issue form, loan", () => open(loanWithout, "issue", "LOAN")],
    ["edit form", () => open(fdWith, "edit")],
    ["edit form, loan", () => open(loanWith, "edit", "LOAN")],
    ["delete question", () => open(fdWith, "delete")],
    ["delete question with legacy fields in the reply", () => open(withLegacyData(fdWith), "delete")],
    ["edit form with legacy fields in the reply", () => open(withLegacyData(fdWith), "edit")],
    ["issue form with legacy fields in the reply", () => open(withLegacyData(fdWithout), "issue")],
    ["a certificate that appeared meanwhile", () => open(fdWith, "issue")],
    ["a certificate that went meanwhile", () => open(fdWithout, "edit")],
    ["issued", async () => {
      await open(fdWithout, "issue");
      fill(fdWithout);
      axios.post.mockResolvedValue({ status: 201, data: fdWith });
      await press("Issue certificate");
    }],
    ["issued, loan", async () => {
      await open(loanWithout, "issue", "LOAN");
      fill(loanWithout);
      click(checkboxByLabel("fully repaid"));
      axios.post.mockResolvedValue({ status: 201, data: loanWith });
      await press("Issue certificate");
    }],
    ["already issued", async () => {
      await open(fdWithout, "issue");
      fill(fdWithout);
      axios.post.mockResolvedValue({ status: 200, data: fdWith });
      await press("Issue certificate");
    }],
    ["updated", async () => {
      await open(fdWith, "edit");
      axios.put.mockResolvedValue({ status: 200, data: fdWith });
      await press("Save changes");
    }],
    ["deleted", async () => {
      await open(fdWith, "delete");
      axios.delete.mockResolvedValue({ status: 200, data: fdWithout });
      await press("Delete certificate");
    }],
    ["field errors", async () => {
      await open(fdWithout, "issue");
      axios.post.mockRejectedValue(
        apiError(400, { error: "Please correct the highlighted fields.", fields: { closureAmount: "Enter the closure amount." } })
      );
      await press("Issue certificate");
    }],
    ["sign-in expired", async () => {
      await open(fdWith, "delete");
      axios.delete.mockRejectedValue(apiError(401, { error: "jwt expired" }));
      await press("Delete certificate");
    }],
    ["changed by someone else", async () => {
      await open(fdWith, "edit");
      axios.put.mockRejectedValue(apiError(409, { error: "This certificate was changed by someone else. Close this window, reload the report and try again." }));
      await press("Save changes");
    }],
    ["network failure", async () => {
      await open(fdWith, "delete");
      axios.delete.mockRejectedValue(new Error("Network Error"));
      await press("Delete certificate");
    }],
  ];

  it.each(STEPS)("the dialog step '%s' shows nothing of the removed features", async (_name, reachStep) => {
    await reachStep();

    expect(dialog().outerHTML).not.toMatch(REMOVED);
    expect(dialog().querySelector("ul, ol")).toBeNull(); // no list of old certificates
    expect(fieldByLabel("Reason")).toBeNull(); // no reason box
    expect(buttonByText("Show latest", dialog())).toBeUndefined();
    // What an old reply may still carry is not shown.
    expect(dialog().textContent).not.toContain("NDC/1004");
    expect(dialog().textContent).not.toContain("Wrong amount");
    expect(dialog().textContent).not.toContain("staff@example.com");

    // ... and the dialog never asks the server for a removed address.
    const urls = ["get", "post", "put", "delete"].flatMap((method) => axios[method].mock.calls.map(([url]) => url));
    expect(urls.filter((url) => REMOVED_ADDRESS.test(url))).toEqual([]);
  });

  it("the report rows show nothing of the removed features", async () => {
    const rows = [
      { _id: "a1", receiptNo: "RPD/FD/1001", accountNo: "1001", createdAt: "2026-12-01T05:00:00.000Z" },
      { _id: "b2", receiptNo: "RPD/FD/1002", accountNo: "1002", createdAt: "2026-12-02T05:00:00.000Z", certificateNo: "RPD/FD/NDC/1005" },
    ];
    axios.get.mockResolvedValue({ data: rows });
    render(<Report />);
    type(document.querySelector(".form-row select"), "FD");
    const [start, end] = document.querySelectorAll(".form-row input[type=date]");
    type(start, "2026-12-01");
    type(end, "2026-12-31");
    click(buttonByText("Get Report"));
    await settle();

    expect(document.querySelectorAll(".row-actions-menu button")).toHaveLength(4);
    expect(document.querySelector(".report-table").outerHTML).not.toMatch(REMOVED);
  });
});
