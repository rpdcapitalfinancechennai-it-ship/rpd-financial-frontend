import { act } from "react";
import axios from "axios";
import NoDueCertificateDialog from "./NoDueCertificateDialog";
import { API } from "../api";
import { buttonByText, cleanup, click, dialog, fieldByLabel, keyDown, render, settle, type } from "../testUtils";

jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn() }));

// What the server sends (see the backend's noDueCertificateService view()).
const labels = {
  title: "FD No Due Certificate",
  recordNumber: "FD No",
  date: "Closure Date",
  dateNoun: "closure date",
  startNoun: "deposit date",
  amount: "Closure / Maturity Amount (₹)",
  amountNoun: "closure amount",
  address: "Depositor Address",
};
const limits = { amountMax: 100000000000, addressMax: 250, reasonMin: 5, reasonMax: 200 };
const record = { id: "rec1", receiptNo: "RPD/FD/1002", number: "FD-500", name: "Test Depositor", startDate: "2025-12-01T00:00:00.000Z" };
const emptyView = { certificateNo: null, closureDate: null, record, current: null, suggestedAddress: "9 New Street", history: [], labels, limits };
const current = {
  certificateNo: "RPD/FD/NDC/1005",
  closureDate: "2026-12-05T00:00:00.000Z",
  closureAmount: 115000,
  address: "9 New Street",
  issuedAt: "2026-12-05T04:30:00.000Z",
};
const cancelledEntry = {
  index: 0,
  certificateNo: "RPD/FD/NDC/1004",
  closureDate: "2026-12-01T00:00:00.000Z",
  closureAmount: 112000,
  issuedAt: "2026-12-01T04:30:00.000Z",
  cancelledAt: "2026-12-05T05:00:00.000Z",
  cancelReason: "Wrong amount",
  cancelledBy: "rpdcf@gmail.com",
  replacedBy: "RPD/FD/NDC/1005",
};
const activeView = { ...emptyView, certificateNo: current.certificateNo, closureDate: current.closureDate, current };
const activeWithHistory = { ...activeView, history: [cancelledEntry] };

const apiError = (status, data) => Object.assign(new Error("request failed"), { response: { status, data } });
const fakeToken = ["header", btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })), "signature"].join(".");
const base = `${API}/fd/rec1/no-due-certificate`;
const signedIn = { headers: { Authorization: `Bearer ${fakeToken}` } };

let onChanged;
let onClose;

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.setItem("token", fakeToken);
  window.open = jest.fn();
  onChanged = jest.fn();
  onClose = jest.fn();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const open = async (view = emptyView, recordType = "FD") => {
  axios.get.mockResolvedValue({ data: view });
  render(<NoDueCertificateDialog recordType={recordType} recordId="rec1" onChanged={onChanged} onClose={onClose} />);
  await settle();
};
const press = async (text) => {
  click(buttonByText(text, dialog()));
  await settle();
};
const text = () => dialog().textContent;
const fillIssueForm = () => {
  type(fieldByLabel("Closure Date"), "2026-12-05");
  type(fieldByLabel("Closure / Maturity Amount"), "115000");
};

describe("NoDueCertificateDialog: opening", () => {
  it("asks the server for the certificate and uses the server's words and the saved address", async () => {
    await open();
    expect(axios.get).toHaveBeenCalledWith(base);
    expect(document.getElementById(dialog().getAttribute("aria-labelledby")).textContent).toBe("FD No Due Certificate");
    expect(fieldByLabel("Closure Date")).not.toBeNull();
    expect(fieldByLabel("Depositor Address").value).toBe("9 New Street");
  });

  it("uses the loan address for a loan", async () => {
    await open(emptyView, "LOAN");
    expect(axios.get).toHaveBeenCalledWith(`${API}/loan/rec1/no-due-certificate`);
  });

  it("shows a message and Try again when the certificate cannot be loaded", async () => {
    axios.get.mockRejectedValueOnce(apiError(500, { error: "Something went wrong. Please try again." }));
    render(<NoDueCertificateDialog recordType="FD" recordId="rec1" onChanged={onChanged} onClose={onClose} />);
    await settle();
    expect(text()).toContain("Something went wrong. Please try again.");
    axios.get.mockResolvedValue({ data: emptyView });
    await press("Try again");
    expect(fieldByLabel("Closure Date")).not.toBeNull();
  });
});

describe("NoDueCertificateDialog: issue", () => {
  it("does not send an empty form, and says which boxes are empty", async () => {
    await open();
    await press("Issue certificate");
    expect(axios.post).not.toHaveBeenCalled();
    expect([...dialog().querySelectorAll(".form-field .error")].map((e) => e.textContent)).toEqual([
      "Closure Date is required.",
      "Closure / Maturity Amount (₹) is required.",
    ]);
    expect(fieldByLabel("Closure Date").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(fieldByLabel("Closure Date"));
  });

  it("issues the certificate, tells the report, and offers the download", async () => {
    await open();
    fillIssueForm();
    axios.post.mockResolvedValue({ status: 201, data: activeView });
    await press("Issue certificate");

    expect(axios.post).toHaveBeenCalledWith(
      base,
      { closureDate: "2026-12-05", closureAmount: "115000", address: "9 New Street" },
      signedIn
    );
    expect(onChanged).toHaveBeenCalledWith(activeView);
    expect(text()).toContain("Certificate issued");
    expect(text()).toContain("RPD/FD/NDC/1005");

    click(buttonByText("Download certificate", dialog()));
    expect(window.open).toHaveBeenCalledWith(`${base}/pdf`, "_blank", "noopener,noreferrer");
  });

  it("puts the server's field errors next to their own boxes and focuses the first one", async () => {
    await open();
    fillIssueForm();
    axios.post.mockRejectedValue(
      apiError(400, {
        error: "Please correct the highlighted fields.",
        fields: { closureAmount: "Enter the closure amount: more than 0, with at most 2 decimals." },
      })
    );
    await press("Issue certificate");

    const amount = fieldByLabel("Closure / Maturity Amount");
    expect(amount.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(amount.getAttribute("aria-describedby")).textContent).toContain("more than 0");
    expect(fieldByLabel("Closure Date").getAttribute("aria-invalid")).toBeNull();
    expect(dialog().querySelector('[role="alert"]').textContent).toContain("Please correct the highlighted fields.");
    expect(document.activeElement).toBe(amount);
  });

  it("shows the existing certificate when someone else issued one first (the server changes nothing)", async () => {
    await open();
    fillIssueForm();
    axios.post.mockResolvedValue({ status: 200, data: activeView });
    await press("Issue certificate");
    expect(text()).toContain("already had a certificate");
    expect(text()).toContain("Current certificate");
    expect(onChanged).toHaveBeenCalledWith(activeView);
  });

  it("sends one request only, and locks the dialog while it saves", async () => {
    await open();
    fillIssueForm();
    let finish;
    axios.post.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    click(buttonByText("Issue certificate", dialog()));
    await settle();
    click(buttonByText("Saving…", dialog()));
    await settle();

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(buttonByText("Saving…", dialog()).disabled).toBe(true);
    expect(dialog().querySelector(".modal-close").disabled).toBe(true);
    keyDown("Escape");
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finish({ status: 201, data: activeView }));
    expect(text()).toContain("Certificate issued");
  });

  it("sends no sign-in header when nobody is signed in", async () => {
    localStorage.clear();
    await open();
    fillIssueForm();
    axios.post.mockResolvedValue({ status: 201, data: activeView });
    await press("Issue certificate");
    expect(axios.post.mock.calls[0][2]).toEqual({});
  });
});

describe("NoDueCertificateDialog: an issued certificate", () => {
  it("shows the facts and the cancelled history, with a download for each cancelled copy", async () => {
    await open(activeWithHistory);
    expect(text()).toContain("Current certificate");
    expect(text()).toContain("RPD/FD/NDC/1005");
    expect(text()).toContain("1,15,000");
    expect(text()).toContain("Cancelled certificates (1)");
    expect(text()).toContain("Reason: Wrong amount");
    expect(text()).toContain("Replaced by RPD/FD/NDC/1005");

    click(buttonByText("Download cancelled copy", dialog()));
    expect(window.open).toHaveBeenCalledWith(`${base}/history/0/pdf`, "_blank", "noopener,noreferrer");
    click(buttonByText("Download certificate", dialog()));
    expect(window.open).toHaveBeenCalledWith(`${base}/pdf`, "_blank", "noopener,noreferrer");
  });

  it("corrects and reissues: the form starts with the current details, a reason is needed, the old number is sent", async () => {
    await open(activeView);
    await press("Correct and reissue");
    expect(fieldByLabel("Closure Date").value).toBe("2026-12-05");
    expect(fieldByLabel("Closure / Maturity Amount").value).toBe("115000");

    await press("Cancel old and issue new");
    expect(axios.post).not.toHaveBeenCalled();
    expect(text()).toContain("Reason is required.");

    type(fieldByLabel("Closure / Maturity Amount"), "116000");
    type(fieldByLabel("Reason"), "Amount was typed wrong");
    const reissued = { ...activeWithHistory, certificateNo: "RPD/FD/NDC/1006", current: { ...current, certificateNo: "RPD/FD/NDC/1006", closureAmount: 116000, reissuedFrom: "RPD/FD/NDC/1005" } };
    axios.post.mockResolvedValue({ data: reissued });
    await press("Cancel old and issue new");

    expect(axios.post).toHaveBeenCalledWith(
      `${base}/reissue`,
      {
        certificateNo: "RPD/FD/NDC/1005",
        reason: "Amount was typed wrong",
        closureDate: "2026-12-05",
        closureAmount: "116000",
        address: "9 New Street",
      },
      signedIn
    );
    expect(onChanged).toHaveBeenCalledWith(reissued);
    expect(text()).toContain("New certificate issued");
    expect(text()).toContain("RPD/FD/NDC/1006");
    expect(text()).toContain("Certificate RPD/FD/NDC/1005 is cancelled");
  });

  it("goes back from the reissue form without changing anything", async () => {
    await open(activeView);
    await press("Correct and reissue");
    await press("Back");
    expect(text()).toContain("Current certificate");
    expect(axios.post).not.toHaveBeenCalled();
  });

  it("cancels with a reason only, then offers the cancelled copy and a new certificate", async () => {
    await open(activeView);
    await press("Cancel certificate");
    expect(fieldByLabel("Closure Date")).toBeNull();
    type(fieldByLabel("Reason"), "Customer kept the deposit");
    const afterCancel = { ...emptyView, history: [cancelledEntry] };
    axios.post.mockResolvedValue({ data: afterCancel });
    click(buttonByText("Cancel certificate", dialog().querySelector("form")));
    await settle();

    expect(axios.post).toHaveBeenCalledWith(
      `${base}/cancel`,
      { certificateNo: "RPD/FD/NDC/1005", reason: "Customer kept the deposit" },
      signedIn
    );
    expect(onChanged).toHaveBeenCalledWith(afterCancel);
    expect(text()).toContain("Certificate cancelled");
    expect(text()).toContain("RPD/FD/NDC/1005");

    click(buttonByText("Download cancelled copy", dialog()));
    expect(window.open).toHaveBeenCalledWith(`${base}/history/0/pdf`, "_blank", "noopener,noreferrer");

    await press("Issue a new certificate");
    expect(fieldByLabel("Closure Date")).not.toBeNull();
    expect(fieldByLabel("Depositor Address").value).toBe("9 New Street");
  });
});

describe("NoDueCertificateDialog: things that go wrong", () => {
  it("says so when the certificate changed meanwhile, and Show latest reads it again", async () => {
    await open(activeView);
    await press("Correct and reissue");
    type(fieldByLabel("Reason"), "Amount was typed wrong");
    axios.post.mockRejectedValue(apiError(409, { error: "This certificate was changed by someone else. Close this window, reload the report and try again." }));
    await press("Cancel old and issue new");
    expect(text()).toContain("changed by someone else");

    const latest = { ...activeView, certificateNo: "RPD/FD/NDC/1009", current: { ...current, certificateNo: "RPD/FD/NDC/1009" } };
    axios.get.mockResolvedValue({ data: latest });
    await press("Show latest");
    expect(axios.get).toHaveBeenCalledTimes(2);
    expect(onChanged).toHaveBeenCalledWith(latest);
    expect(text()).toContain("RPD/FD/NDC/1009");
  });

  it("asks the user to sign in again when the server says 401", async () => {
    await open(activeView);
    await press("Cancel certificate");
    type(fieldByLabel("Reason"), "Customer kept the deposit");
    axios.post.mockRejectedValue(apiError(401, { error: "Sign in to continue." }));
    click(buttonByText("Cancel certificate", dialog().querySelector("form")));
    await settle();
    expect(text()).toContain("Your sign-in has ended");
  });

  it("explains a network failure in plain words", async () => {
    await open();
    fillIssueForm();
    axios.post.mockRejectedValue(new Error("Network Error"));
    await press("Issue certificate");
    expect(text()).toContain("Could not reach the server");
  });
});
