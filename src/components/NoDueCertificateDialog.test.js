import { act, useState } from "react";
import axios from "axios";
import NoDueCertificateDialog from "./NoDueCertificateDialog";
import { API } from "../api";
import {
  apiError,
  buttonByText,
  certificateView,
  checkboxByLabel,
  cleanup,
  click,
  dialog,
  failOnConsoleProblems,
  fakeToken,
  fieldByLabel,
  issuedCertificate,
  keyDown,
  render,
  settle,
  type,
} from "../testUtils";

jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }));

// What the server sends (see the backend's noDueCertificateService view()).
const certificate = issuedCertificate("RPD/FD/NDC/1005"); // closure date 05 Dec 2026, amount 1,15,000
const withCertificate = certificateView({ certificate });
const withoutCertificate = certificateView();
const loanWithoutCertificate = certificateView({ type: "LOAN" });
const base = `${API}/fd/rec1/no-due-certificate`;
const loanBase = `${API}/loan/rec1/no-due-certificate`;

// The messages the server really sends (backend: noDueCertificateService.js and noDueCertificateRules.js).
const STALE = "This certificate was changed by someone else. Close this window, reload the report and try again.";
const FIX_FIELDS = "Please correct the highlighted fields.";
const AMOUNT_RULE = "Enter the closure amount: more than 0, with at most 2 decimals.";
const EXPIRED = "Your sign-in has expired. Please sign in again.";
const REPAID_RULE = "Please tick the box to confirm the loan is fully repaid and the balance is zero.";

let token;
let onChanged;
let onClose;

beforeEach(() => {
  jest.resetAllMocks();
  token = fakeToken();
  localStorage.setItem("token", token);
  window.open = jest.fn();
  window.confirm = jest.fn();
  window.alert = jest.fn();
  onChanged = jest.fn();
  onClose = jest.fn();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  // The dialog asks and tells inside its own box. It never uses the browser's pop-ups.
  expect(window.confirm).not.toHaveBeenCalled();
  expect(window.alert).not.toHaveBeenCalled();
});

failOnConsoleProblems();

const signedIn = () => ({ headers: { Authorization: `Bearer ${token}` } });

const open = async (view, { action = "issue", recordType = "FD" } = {}) => {
  axios.get.mockResolvedValue({ data: view });
  render(
    <NoDueCertificateDialog recordType={recordType} recordId="rec1" action={action} onChanged={onChanged} onClose={onClose} />
  );
  await settle();
};
const press = async (name) => {
  click(buttonByText(name, dialog()));
  await settle();
};
const text = () => dialog().textContent;
const heading = () => dialog().querySelector(".dialog-heading").textContent;
const actionButtons = () => [...dialog().querySelectorAll(".modal-body button")].map((button) => button.textContent.trim());
const dialogTitle = () => document.getElementById(dialog().getAttribute("aria-labelledby")).textContent;

// The two closure boxes, found by the words of the view that is open (an FD and a loan use different words).
const dateBox = (view) => fieldByLabel(view.labels.date);
const amountBox = (view) => fieldByLabel(view.labels.amount);
const fillClosure = (view, date = "2026-12-05", amount = "115000") => {
  type(dateBox(view), date);
  type(amountBox(view), amount);
};

// The message shown for a box, after checking that it is linked to the box for screen readers.
const messageOf = (control) => {
  const message = control.closest(".form-field").querySelector(".error");
  expect(control.getAttribute("aria-invalid")).toBe("true");
  expect(control.getAttribute("aria-describedby").split(" ")).toContain(message.id);
  return message.textContent;
};

// The facts list of the delete question as { "Certificate No": "RPD/FD/NDC/1005", ... }.
const factsOf = () =>
  Object.fromEntries([...dialog().querySelectorAll("dt")].map((term) => [term.textContent, term.nextElementSibling.textContent]));

// No box and no text may show a missing value as a word.
const JUNK = /undefined|null|NaN/;
const expectNoJunk = () => {
  expect(text()).not.toMatch(JUNK);
  dialog()
    .querySelectorAll("input, textarea")
    .forEach((control) => expect(control.value).not.toMatch(JUNK));
};

describe("NoDueCertificateDialog: opening", () => {
  it("reads the record first (a read sends no sign-in header), then shows the issue form in the server's words", async () => {
    await open(withoutCertificate);

    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.get).toHaveBeenCalledWith(base, signedIn());
    expect(dialogTitle()).toBe("FD No Due Certificate");
    expect(heading()).toBe("Issue certificate");
    expect(text()).toContain("FD No FD-500 · Test Depositor");
    expect(dateBox(withoutCertificate).getAttribute("aria-required")).toBe("true");
    expect(amountBox(withoutCertificate).getAttribute("aria-required")).toBe("true");
    expect(fieldByLabel("Depositor Address").value).toBe("9 New Street");
    expect(actionButtons()).toEqual(["Issue certificate", "Close"]);
    expect(document.activeElement).toBe(dateBox(withoutCertificate));
  });

  it("says Loading… until the server answers", async () => {
    let answer;
    axios.get.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(<NoDueCertificateDialog recordType="FD" recordId="rec1" onChanged={onChanged} onClose={onClose} />);
    await settle();

    expect(dialog().querySelector('[role="status"]').textContent).toBe("Loading…");
    expect(dialogTitle()).toBe("No Due Certificate");
    expect(dialog().querySelector("form")).toBeNull();

    await act(async () => answer({ data: withoutCertificate }));
    expect(dialog().querySelector("form")).not.toBeNull();
    expect(dialogTitle()).toBe("FD No Due Certificate");
  });

  it("asks the loan address for a loan and uses the loan's own words", async () => {
    await open(loanWithoutCertificate, { recordType: "LOAN" });

    expect(axios.get).toHaveBeenCalledWith(loanBase, signedIn());
    expect(dialogTitle()).toBe("Loan No Due Certificate");
    expect(text()).toContain("Loan No L-77 · Test Borrower · Loan amount ₹2,50,000");
    expect(fieldByLabel("Settlement Date")).not.toBeNull();
    expect(fieldByLabel("Total Amount Paid")).not.toBeNull();
    expect(fieldByLabel("Customer Address").value).toBe("7 Loan Street");
  });

  it("shows a message with Try again when the record cannot be read, and Try again repeats the same action", async () => {
    axios.get.mockRejectedValueOnce(apiError(500, { error: "Something went wrong. Please try again." }));
    render(
      <NoDueCertificateDialog recordType="FD" recordId="rec1" action="edit" onChanged={onChanged} onClose={onClose} />
    );
    await settle();

    expect(text()).toContain("Something went wrong. Please try again.");
    expect(actionButtons()).toEqual(["Try again", "Close"]);
    expect(onChanged).not.toHaveBeenCalled();

    axios.get.mockResolvedValue({ data: withCertificate });
    await press("Try again");
    expect(axios.get).toHaveBeenCalledTimes(2);
    expect(heading()).toBe("Edit certificate");
    expect(dateBox(withCertificate).value).toBe("2026-12-05");
  });

  it("does not read the record again, and keeps what was typed, when its page draws again with a new onChanged", async () => {
    axios.get.mockResolvedValue({ data: withoutCertificate });
    function Page() {
      const [draws, setDraws] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setDraws(draws + 1)}>
            Draw again
          </button>
          <NoDueCertificateDialog recordType="FD" recordId="rec1" onChanged={() => draws} onClose={onClose} />
        </>
      );
    }
    render(<Page />);
    await settle();
    fillClosure(withoutCertificate);

    click(buttonByText("Draw again"));
    await settle();

    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(dateBox(withoutCertificate).value).toBe("2026-12-05");
    expect(amountBox(withoutCertificate).value).toBe("115000");
  });
});

describe("NoDueCertificateDialog: issue an FD certificate", () => {
  it("sends date, amount and address with the sign-in header, tells the report, and offers the download", async () => {
    await open(withoutCertificate);
    fillClosure(withoutCertificate);
    axios.post.mockResolvedValue({ status: 201, data: withCertificate });
    await press("Issue certificate");

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      base,
      { closureDate: "2026-12-05", closureAmount: "115000", address: "9 New Street" },
      signedIn()
    );
    expect(axios.post.mock.calls[0][1]).not.toHaveProperty("loanFullyRepaid"); // only a loan has that question
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledWith(withCertificate);

    expect(text()).toContain("Certificate issued.");
    expect(text()).toContain("RPD/FD/NDC/1005");
    expect(actionButtons()).toEqual(["Download Certificate", "Close"]);
    expect(document.activeElement.getAttribute("role")).toBe("status"); // the result takes the focus, so it is read out

    click(buttonByText("Download Certificate", dialog()));
    expect(window.open).toHaveBeenCalledWith(`${base}/pdf`, "_blank", "noopener,noreferrer");
    click(buttonByText("Close", dialog()));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("sends the address as typed, and has no tick box for an FD", async () => {
    await open(withoutCertificate);
    expect(dialog().querySelector('input[type="checkbox"]')).toBeNull();
    fillClosure(withoutCertificate);
    type(fieldByLabel("Depositor Address"), "12 Lake Road, Chennai");
    axios.post.mockResolvedValue({ status: 201, data: withCertificate });
    await press("Issue certificate");
    expect(axios.post.mock.calls[0][1].address).toBe("12 Lake Road, Chennai");
  });

  it("has no rules of its own: an empty form goes to the server, and the server's messages come back", async () => {
    await open(withoutCertificate);
    axios.post.mockRejectedValueOnce(
      apiError(400, {
        error: FIX_FIELDS,
        fields: { closureDate: "Enter the closure date as a real date.", closureAmount: AMOUNT_RULE },
      })
    );
    await press("Issue certificate");

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(base, { closureDate: "", closureAmount: "", address: "9 New Street" }, signedIn());
    expect(messageOf(dateBox(withoutCertificate))).toBe("Enter the closure date as a real date.");
    expect(messageOf(amountBox(withoutCertificate))).toBe(AMOUNT_RULE);
    expect(dialog().querySelector('[role="alert"]').textContent).toContain(FIX_FIELDS);
    expect(document.activeElement).toBe(dateBox(withoutCertificate));
    expect(onChanged).not.toHaveBeenCalled();

    // After the person corrects the boxes, the same dialog sends again and finishes.
    fillClosure(withoutCertificate);
    axios.post.mockResolvedValueOnce({ status: 201, data: withCertificate });
    await press("Issue certificate");
    expect(axios.post).toHaveBeenCalledTimes(2);
    expect(text()).toContain("Certificate issued.");
  });

  it.each([
    ["the amount", { closureAmount: AMOUNT_RULE }, "Closure / Maturity Amount"],
    ["the address", { address: "The address is too long (at most 250 characters)." }, "Depositor Address"],
    [
      "the date and the amount",
      { closureAmount: AMOUNT_RULE, closureDate: "The closure date cannot be before the deposit date (01/12/2025)." },
      "Closure Date",
    ],
  ])("puts the server's messages for %s by their own boxes, and focuses the first of them", async (_name, fields, firstBox) => {
    await open(withoutCertificate);
    fillClosure(withoutCertificate);
    axios.post.mockRejectedValue(apiError(400, { error: FIX_FIELDS, fields }));
    await press("Issue certificate");

    const boxes = { closureDate: "Closure Date", closureAmount: "Closure / Maturity Amount", address: "Depositor Address" };
    const [wrong, fine] = [Object.keys(boxes).filter((name) => fields[name]), Object.keys(boxes).filter((name) => !fields[name])];
    wrong.forEach((name) => expect(messageOf(fieldByLabel(boxes[name]))).toBe(fields[name]));
    fine.forEach((name) => expect(fieldByLabel(boxes[name]).getAttribute("aria-invalid")).toBeNull());
    expect(document.activeElement).toBe(fieldByLabel(firstBox));
    expect(dateBox(withoutCertificate).value).toBe("2026-12-05"); // what was typed is still there
    expect(amountBox(withoutCertificate).value).toBe("115000");
    expect(dialog().querySelector('[role="alert"]').textContent).toContain(FIX_FIELDS);
  });

  it("shows the certificate that someone else issued first, and writes nothing (the server answers 200)", async () => {
    await open(withoutCertificate);
    fillClosure(withoutCertificate);
    axios.post.mockResolvedValue({ status: 200, data: withCertificate });
    await press("Issue certificate");

    expect(text()).toContain("This record already has a certificate (RPD/FD/NDC/1005), so nothing was changed.");
    expect(text()).not.toContain("Certificate issued.");
    expect(actionButtons()).toEqual(["Close"]);
    expect(onChanged).toHaveBeenCalledWith(withCertificate); // the report row now shows the certificate
  });

  it("sends one request only, and locks the dialog while it saves", async () => {
    await open(withoutCertificate);
    fillClosure(withoutCertificate);
    let finish;
    axios.post.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    click(buttonByText("Issue certificate", dialog()));
    await settle();
    click(buttonByText("Saving…", dialog()));
    await settle();

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(buttonByText("Saving…", dialog()).disabled).toBe(true);
    expect(buttonByText("Close", dialog()).disabled).toBe(true);
    expect(dialog().querySelector(".modal-close").disabled).toBe(true);
    keyDown("Escape");
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finish({ status: 201, data: withCertificate }));
    expect(text()).toContain("Certificate issued.");
  });

  it("keeps the form and says what the server says when the server is busy (503)", async () => {
    await open(withoutCertificate);
    fillClosure(withoutCertificate);
    axios.post.mockRejectedValue(apiError(503, { error: "The server is busy. Please try again in a moment." }));
    await press("Issue certificate");

    expect(dialog().querySelector('[role="alert"]').textContent).toContain("The server is busy. Please try again in a moment.");
    expect(actionButtons()).toEqual(["Issue certificate", "Close"]);
    expect(buttonByText("Issue certificate", dialog()).disabled).toBe(false);
    expect(dateBox(withoutCertificate).value).toBe("2026-12-05");
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("explains a network failure in plain words", async () => {
    await open(withoutCertificate);
    fillClosure(withoutCertificate);
    axios.post.mockRejectedValue(new Error("Network Error"));
    await press("Issue certificate");
    expect(text()).toContain("Could not reach the server. Check the internet connection and try again.");
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("says so, and sends nothing, when the record already has a certificate by the time the dialog opens", async () => {
    await open(withCertificate, { action: "issue" });

    expect(text()).toContain("This record already has a certificate (RPD/FD/NDC/1005), so nothing was changed.");
    expect(dialog().querySelector("form")).toBeNull();
    expect(actionButtons()).toEqual(["Close"]);
    expect(axios.post).not.toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalledWith(withCertificate); // the report row corrects itself
    expect(document.activeElement.getAttribute("role")).toBe("status");
  });
});

describe("NoDueCertificateDialog: issue a loan certificate", () => {
  const loanIssued = certificateView({ type: "LOAN", certificate: issuedCertificate("RPD/L/NDC/1002") });
  const closureBoxes = () => [dateBox(loanWithoutCertificate), amountBox(loanWithoutCertificate)];

  it("shows the required tick box with the server's words, after the other boxes and not ticked", async () => {
    await open(loanWithoutCertificate, { recordType: "LOAN" });

    const tick = checkboxByLabel("I confirm this loan is fully repaid and the balance is zero");
    expect(tick).not.toBeNull();
    expect(tick.checked).toBe(false);
    expect(tick.getAttribute("aria-required")).toBe("true");
    expect(tick.closest("label").querySelector(".required-mark").getAttribute("aria-hidden")).toBe("true");
    const boxes = [...dialog().querySelectorAll("input, textarea")];
    expect(boxes.indexOf(tick)).toBe(boxes.length - 1);
  });

  it("sends loanFullyRepaid as true (a real boolean) once the box is ticked", async () => {
    await open(loanWithoutCertificate, { recordType: "LOAN" });
    fillClosure(loanWithoutCertificate, "2026-12-05", "250000");
    click(checkboxByLabel("fully repaid"));
    axios.post.mockResolvedValue({ status: 201, data: loanIssued });
    await press("Issue certificate");

    expect(axios.post).toHaveBeenCalledWith(
      loanBase,
      { closureDate: "2026-12-05", closureAmount: "250000", address: "7 Loan Street", loanFullyRepaid: true },
      signedIn()
    );
    expect(axios.post.mock.calls[0][1].loanFullyRepaid).toBe(true);
    expect(onChanged).toHaveBeenCalledWith(loanIssued);
    expect(text()).toContain("Certificate issued.");
    expect(text()).toContain("RPD/L/NDC/1002");

    click(buttonByText("Download Certificate", dialog()));
    expect(window.open).toHaveBeenCalledWith(`${loanBase}/pdf`, "_blank", "noopener,noreferrer");
  });

  it("sends false when the box is not ticked, and shows the server's message by the tick box and focuses it", async () => {
    await open(loanWithoutCertificate, { recordType: "LOAN" });
    fillClosure(loanWithoutCertificate, "2026-12-05", "250000");
    axios.post.mockRejectedValue(apiError(400, { error: FIX_FIELDS, fields: { loanFullyRepaid: REPAID_RULE } }));
    await press("Issue certificate");

    expect(axios.post.mock.calls[0][1].loanFullyRepaid).toBe(false);
    const tick = checkboxByLabel("fully repaid");
    expect(messageOf(tick)).toBe(REPAID_RULE);
    expect(document.activeElement).toBe(tick);
    closureBoxes().forEach((box) => expect(box.getAttribute("aria-invalid")).toBeNull());
    expect(onChanged).not.toHaveBeenCalled();

    // Ticking the box and sending again finishes the job.
    click(tick);
    axios.post.mockResolvedValue({ status: 201, data: loanIssued });
    await press("Issue certificate");
    expect(axios.post).toHaveBeenCalledTimes(2);
    expect(axios.post.mock.calls[1][1].loanFullyRepaid).toBe(true);
    expect(text()).toContain("Certificate issued.");
  });

  it("focuses the first box with a message, in page order, when the tick box is not the only one", async () => {
    await open(loanWithoutCertificate, { recordType: "LOAN" });
    axios.post.mockRejectedValue(
      apiError(400, {
        error: FIX_FIELDS,
        fields: { loanFullyRepaid: REPAID_RULE, closureAmount: "Enter the total amount paid: more than 0, with at most 2 decimals." },
      })
    );
    await press("Issue certificate");

    expect(messageOf(amountBox(loanWithoutCertificate))).toContain("Enter the total amount paid");
    expect(messageOf(checkboxByLabel("fully repaid"))).toBe(REPAID_RULE);
    expect(document.activeElement).toBe(amountBox(loanWithoutCertificate));
  });
});

describe("NoDueCertificateDialog: edit", () => {
  it("opens with the certificate as it is saved now: the date, the amount and the address, and the number stays the same", async () => {
    await open(withCertificate, { action: "edit" });

    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.get).toHaveBeenCalledWith(base, signedIn());
    expect(heading()).toBe("Edit certificate");
    expect(dateBox(withCertificate).value).toBe("2026-12-05");
    expect(amountBox(withCertificate).value).toBe("115000");
    expect(dialog().querySelectorAll("form input, form textarea, form select")).toHaveLength(3);
    expect(fieldByLabel("Depositor Address").value).toBe("9 New Street");
    expect(text()).toContain("Certificate number stays the same: RPD/FD/NDC/1005.");
    expect(text()).toContain("You can change the date, the amount and the address.");
    expect(text()).toContain("FD No FD-500 · Test Depositor");
    expect(actionButtons()).toEqual(["Save changes", "Close"]);
    expect(document.activeElement).toBe(dateBox(withCertificate));
    expectNoJunk();
  });

  it("sends the number it just read, with the new date and amount, and the sign-in header (a PUT)", async () => {
    // The row of the report may still say 1001: the dialog goes by what the server says now.
    const current = certificateView({ certificate: issuedCertificate("RPD/FD/NDC/1009") });
    await open(current, { action: "edit" });
    fillClosure(current, "2026-12-07", "116000.50");
    const updated = certificateView({
      certificate: issuedCertificate("RPD/FD/NDC/1009", { closureDate: "2026-12-07T00:00:00.000Z", closureAmount: 116000.5 }),
    });
    axios.put.mockResolvedValue({ status: 200, data: updated });
    await press("Save changes");

    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(axios.put).toHaveBeenCalledWith(
      base,
      { certificateNo: "RPD/FD/NDC/1009", closureDate: "2026-12-07", closureAmount: "116000.50", address: "9 New Street" },
      signedIn()
    );
    expect(axios.post).not.toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledWith(updated);

    expect(text()).toContain("Certificate updated.");
    expect(text()).toContain("RPD/FD/NDC/1009");
    expect(actionButtons()).toEqual(["Download Certificate", "Close"]);
    click(buttonByText("Download Certificate", dialog()));
    expect(window.open).toHaveBeenCalledWith(`${base}/pdf`, "_blank", "noopener,noreferrer");
  });

  it("edits a loan certificate in the loan's words, and has no 'fully repaid' box and sends no such answer", async () => {
    const loanView = certificateView({ type: "LOAN", certificate: issuedCertificate("RPD/L/NDC/1002") });
    await open(loanView, { action: "edit", recordType: "LOAN" });

    expect(axios.get).toHaveBeenCalledWith(loanBase, signedIn());
    expect(dateBox(loanView).value).toBe("2026-12-05");
    expect(amountBox(loanView).value).toBe("115000");
    expect(dialog().querySelector('input[type="checkbox"]')).toBeNull();

    axios.put.mockResolvedValue({ status: 200, data: loanView });
    await press("Save changes");
    expect(axios.put).toHaveBeenCalledWith(
      loanBase,
      { certificateNo: "RPD/L/NDC/1002", closureDate: "2026-12-05", closureAmount: "115000", address: "9 New Street" },
      signedIn()
    );
  });

  it.each([
    ["missing", undefined],
    ["null", null],
  ])("shows an empty amount box, never a word like undefined, when the old amount is %s", async (_name, amount) => {
    const legacy = { certificateNo: "RPD/FD/NDC/0007", closureDate: "2026-11-30T00:00:00.000Z", closureAmount: amount };
    await open(certificateView({ certificate: legacy }), { action: "edit" });

    expect(amountBox(withCertificate).value).toBe("");
    expect(dateBox(withCertificate).value).toBe("2026-11-30");
    expectNoJunk();
  });

  it("shows an empty date box when the old date is missing", async () => {
    const legacy = { certificateNo: "RPD/FD/NDC/0007", closureAmount: 90000 };
    await open(certificateView({ certificate: legacy }), { action: "edit" });

    expect(dateBox(withCertificate).value).toBe("");
    expect(amountBox(withCertificate).value).toBe("90000");
    expectNoJunk();
  });

  it("shows the server's messages for both boxes when an old certificate breaks today's rules, and both can be fixed", async () => {
    const old = issuedCertificate("RPD/FD/NDC/0003", { closureDate: "2025-11-01T00:00:00.000Z", closureAmount: 0 });
    const oldView = certificateView({ certificate: old });
    await open(oldView, { action: "edit" });
    expect(dateBox(oldView).value).toBe("2025-11-01");
    expect(amountBox(oldView).value).toBe("0");

    axios.put.mockRejectedValueOnce(
      apiError(400, {
        error: FIX_FIELDS,
        fields: {
          closureDate: "The closure date cannot be before the deposit date (01/12/2025).",
          closureAmount: AMOUNT_RULE,
        },
      })
    );
    await press("Save changes");

    expect(messageOf(dateBox(oldView))).toContain("cannot be before the deposit date");
    expect(messageOf(amountBox(oldView))).toBe(AMOUNT_RULE);
    expect(document.activeElement).toBe(dateBox(oldView));
    expect(dateBox(oldView).value).toBe("2025-11-01"); // nothing is cleared
    expect(onChanged).not.toHaveBeenCalled();

    fillClosure(oldView, "2026-12-05", "90000");
    const fixed = certificateView({ certificate: issuedCertificate("RPD/FD/NDC/0003", { closureAmount: 90000 }) });
    axios.put.mockResolvedValueOnce({ status: 200, data: fixed });
    await press("Save changes");

    expect(axios.put).toHaveBeenCalledTimes(2);
    expect(axios.put).toHaveBeenLastCalledWith(
      base,
      { certificateNo: "RPD/FD/NDC/0003", closureDate: "2026-12-05", closureAmount: "90000", address: "9 New Street" },
      signedIn()
    );
    expect(text()).toContain("Certificate updated.");
    expect(onChanged).toHaveBeenCalledWith(fixed);
  });

  it("focuses the amount when only the amount is wrong", async () => {
    await open(withCertificate, { action: "edit" });
    type(amountBox(withCertificate), "0");
    axios.put.mockRejectedValue(apiError(400, { error: FIX_FIELDS, fields: { closureAmount: AMOUNT_RULE } }));
    await press("Save changes");

    expect(messageOf(amountBox(withCertificate))).toBe(AMOUNT_RULE);
    expect(dateBox(withCertificate).getAttribute("aria-invalid")).toBeNull();
    expect(document.activeElement).toBe(amountBox(withCertificate));
  });

  it("shows the server's message and only Close when the certificate was changed by someone else (409)", async () => {
    await open(withCertificate, { action: "edit" });
    type(amountBox(withCertificate), "116000");
    axios.put.mockRejectedValue(apiError(409, { error: STALE }));
    await press("Save changes");

    expect(text()).toContain(STALE);
    expect(actionButtons()).toEqual(["Close"]);
    expect(dialog().querySelector("form")).toBeNull();
    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(onChanged).not.toHaveBeenCalled();

    click(buttonByText("Close", dialog()));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the server's message when the certificate is gone by the time of saving (404)", async () => {
    await open(withCertificate, { action: "edit" });
    axios.put.mockRejectedValue(
      apiError(404, { error: "This record has no certificate now. Close this window and reload the report." })
    );
    await press("Save changes");

    expect(text()).toContain("This record has no certificate now. Close this window and reload the report.");
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("says so, and sends nothing, when the record has no certificate by the time the dialog opens", async () => {
    await open(withoutCertificate, { action: "edit" });

    expect(text()).toContain("This record has no certificate now. Someone may have deleted it.");
    expect(dialog().querySelector("form")).toBeNull();
    expect(actionButtons()).toEqual(["Close"]);
    expect(axios.put).not.toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalledWith(withoutCertificate); // the report row corrects itself
    expect(document.activeElement.getAttribute("role")).toBe("status");
  });

  it("locks the dialog while it saves, and sends one request only", async () => {
    await open(withCertificate, { action: "edit" });
    let finish;
    axios.put.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    click(buttonByText("Save changes", dialog()));
    await settle();
    click(buttonByText("Saving…", dialog()));
    await settle();

    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(buttonByText("Saving…", dialog()).disabled).toBe(true);
    keyDown("Escape");
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finish({ status: 200, data: withCertificate }));
    expect(text()).toContain("Certificate updated.");
  });
});

describe("NoDueCertificateDialog: delete", () => {
  it("opens at the question with the certificate's details, and has sent nothing yet", async () => {
    await open(withCertificate, { action: "delete" });

    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.get).toHaveBeenCalledWith(base, signedIn());
    expect(heading()).toBe("Delete this certificate?");
    expect(text()).toContain("Number RPD/FD/NDC/1005 will never be used again.");

    const facts = factsOf();
    expect(facts).toMatchObject({
      "FD No": "FD-500",
      Name: "Test Depositor",
      "Certificate No": "RPD/FD/NDC/1005",
      "Closure Date": "05 Dec 2026",
      "Closure / Maturity Amount (₹)": "1,15,000",
      "Depositor Address": "9 New Street",
    });
    expect(facts).toHaveProperty(["Issued on"]);

    expect(dialog().querySelector("form")).toBeNull(); // no boxes to fill in
    expect(actionButtons()).toEqual(["Keep certificate", "Delete certificate"]);
    expect(axios.delete).not.toHaveBeenCalled();
    expectNoJunk();
  });

  it("puts the focus on Keep certificate, which is described by the warning, and styles Delete as a danger", async () => {
    await open(withCertificate, { action: "delete" });

    const keep = buttonByText("Keep certificate", dialog());
    expect(document.activeElement).toBe(keep);
    expect(document.getElementById(keep.getAttribute("aria-describedby")).textContent).toContain("will never be used again");
    expect(buttonByText("Delete certificate", dialog()).classList.contains("btn-danger")).toBe(true);
    expect(keep.classList.contains("btn-danger")).toBe(false);
  });

  it("closes with Keep certificate and sends nothing", async () => {
    await open(withCertificate, { action: "delete" });
    await press("Keep certificate");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(axios.delete).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("closes with Esc, and with the close button of the box, and sends nothing", async () => {
    await open(withCertificate, { action: "delete" });
    keyDown("Escape");
    expect(onClose).toHaveBeenCalledTimes(1);

    click(dialog().querySelector(".modal-close"));
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(axios.delete).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("sends the number it just read in the query, with the sign-in header, then shows the result and tells the report", async () => {
    const current = certificateView({ certificate: issuedCertificate("RPD/FD/NDC/1009") });
    await open(current, { action: "delete" });
    axios.delete.mockResolvedValue({ status: 200, data: withoutCertificate });
    await press("Delete certificate");

    expect(axios.delete).toHaveBeenCalledTimes(1);
    expect(axios.delete).toHaveBeenCalledWith(base, { ...signedIn(), params: { certificateNo: "RPD/FD/NDC/1009" } });
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledWith(withoutCertificate);

    expect(text()).toContain("Certificate deleted.");
    expect(text()).toContain("RPD/FD/NDC/1009");
    expect(actionButtons()).toEqual(["Close"]); // nothing left to download
    expect(document.activeElement.getAttribute("role")).toBe("status");
  });

  it("shows 'Deleting…', locks the dialog, and sends one request only", async () => {
    await open(withCertificate, { action: "delete" });
    let finish;
    axios.delete.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    click(buttonByText("Delete certificate", dialog()));
    await settle();
    click(buttonByText("Deleting…", dialog()));
    await settle();

    expect(axios.delete).toHaveBeenCalledTimes(1);
    expect(buttonByText("Deleting…", dialog()).disabled).toBe(true);
    expect(buttonByText("Keep certificate", dialog()).disabled).toBe(true);
    expect(dialog().querySelector(".modal-close").disabled).toBe(true);
    keyDown("Escape");
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finish({ status: 200, data: withoutCertificate }));
    expect(text()).toContain("Certificate deleted.");
  });

  it("keeps the question, with both buttons, when the server fails, so the person can try again", async () => {
    await open(withCertificate, { action: "delete" });
    axios.delete.mockRejectedValueOnce(apiError(500, { error: "Something went wrong. Please try again." }));
    await press("Delete certificate");

    expect(dialog().querySelector('[role="alert"]').textContent).toContain("Something went wrong. Please try again.");
    expect(actionButtons()).toEqual(["Keep certificate", "Delete certificate"]);
    expect(onChanged).not.toHaveBeenCalled();

    axios.delete.mockResolvedValueOnce({ status: 200, data: withoutCertificate });
    await press("Delete certificate");
    expect(axios.delete).toHaveBeenCalledTimes(2);
    expect(text()).toContain("Certificate deleted.");
  });

  it("shows the server's message and only Close when the certificate was changed by someone else (409)", async () => {
    await open(withCertificate, { action: "delete" });
    axios.delete.mockRejectedValue(apiError(409, { error: STALE }));
    await press("Delete certificate");

    expect(text()).toContain(STALE);
    expect(actionButtons()).toEqual(["Close"]);
    expect(axios.delete).toHaveBeenCalledTimes(1);
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("says so, and sends nothing, when the record has no certificate by the time the dialog opens", async () => {
    await open(withoutCertificate, { action: "delete" });

    expect(text()).toContain("This record has no certificate now. Someone may have deleted it.");
    expect(actionButtons()).toEqual(["Close"]);
    expect(axios.delete).not.toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalledWith(withoutCertificate);
  });

  it("shows a dash for the facts an old certificate does not have, and never a word like undefined", async () => {
    // A legacy certificate has only its number, date and amount: no address and no issue time.
    const legacy = { certificateNo: "RPD/FD/NDC/0007", closureDate: "2026-11-30T00:00:00.000Z", closureAmount: 90000 };
    await open(certificateView({ certificate: legacy }), { action: "delete" });

    const facts = factsOf();
    expect(facts["Depositor Address"]).toBe("-");
    expect(facts["Issued on"]).toBe("-");
    expect(facts["Closure / Maturity Amount (₹)"]).toBe("90,000");
    expectNoJunk();
  });

  it("shows a dash for the amount of an old certificate that has none", async () => {
    const legacy = { certificateNo: "RPD/FD/NDC/0007", closureDate: "2026-11-30T00:00:00.000Z" };
    await open(certificateView({ certificate: legacy }), { action: "delete" });
    expect(factsOf()["Closure / Maturity Amount (₹)"]).toBe("-");
    expectNoJunk();
  });
});

// The same three checks for issue, edit and delete: who is signed in, and what happens when the server says 401.
const ACTIONS = [
  {
    name: "issue",
    view: withoutCertificate,
    prepare: () => fillClosure(withoutCertificate),
    submit: "Issue certificate",
    request: () => axios.post,
    configIn: (call) => call[2],
    success: { status: 201, data: withCertificate },
  },
  {
    name: "edit",
    view: withCertificate,
    prepare: () => {},
    submit: "Save changes",
    request: () => axios.put,
    configIn: (call) => call[2],
    success: { status: 200, data: withCertificate },
  },
  {
    name: "delete",
    view: withCertificate,
    prepare: () => {},
    submit: "Delete certificate",
    request: () => axios.delete,
    configIn: (call) => call[1],
    success: { status: 200, data: withoutCertificate },
  },
];

describe.each(ACTIONS.map((item) => [item.name, item]))("NoDueCertificateDialog: signing in, on %s", (_name, step) => {
  const { name, view, prepare, submit, request, configIn, success } = step;

  it("sends the sign-in header", async () => {
    await open(view, { action: name });
    prepare();
    request().mockResolvedValue(success);
    await press(submit);

    expect(request()).toHaveBeenCalledTimes(1);
    expect(configIn(request().mock.calls[0]).headers).toEqual({ Authorization: `Bearer ${token}` });
  });

  it("sends no header when nobody is signed in", async () => {
    localStorage.clear();
    await open(view, { action: name });
    prepare();
    request().mockResolvedValue(success);
    await press(submit);

    expect(request()).toHaveBeenCalledTimes(1);
    expect(configIn(request().mock.calls[0])).not.toHaveProperty("headers");
  });

  it("sends no header with a token that has expired", async () => {
    localStorage.setItem("token", fakeToken(-60));
    await open(view, { action: name });
    prepare();
    request().mockResolvedValue(success);
    await press(submit);

    expect(configIn(request().mock.calls[0])).not.toHaveProperty("headers");
  });

  it("says the sign-in has expired on a 401, and 'Sign in again' runs the app's own session-ending code", async () => {
    await open(view, { action: name });
    prepare();
    request().mockRejectedValue(apiError(401, { error: "Sign in to continue." }));
    await press(submit);

    expect(dialog().querySelector('[role="alert"]').textContent).toContain(EXPIRED);
    expect(onChanged).not.toHaveBeenCalled();
    expect(localStorage.getItem("token")).toBe(token); // kept until the person presses the button, so the words can be read

    const heard = jest.fn();
    window.addEventListener("auth-changed", heard);
    await press("Sign in again");
    window.removeEventListener("auth-changed", heard);

    expect(heard).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("token")).toBeNull();
  });
});
