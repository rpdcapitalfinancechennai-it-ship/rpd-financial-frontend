// Small helpers shared by the component tests (the project has no testing library; this uses React's own test tools).
import { act } from "react";
import { createRoot } from "react-dom/client";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted = [];

// Draws a component into the page. The container is called "root", like the real app's, because the dialog
// makes #root unreachable while it is open.
export function render(element) {
  const container = document.createElement("div");
  container.id = "root";
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  const view = {
    container,
    unmount() {
      act(() => root.unmount());
      container.remove();
    },
  };
  mounted.push(view);
  return view;
}

// Call after every test: removes what the test drew, so one test cannot disturb the next.
export function cleanup() {
  mounted.splice(0).forEach((view) => view.unmount());
  document.body.className = "";
}

export const click = (element) =>
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });

// Types into an input, textarea or select the way React expects (through the browser's own value setter).
export function type(element, value) {
  const prototype = {
    TEXTAREA: HTMLTextAreaElement.prototype,
    SELECT: HTMLSelectElement.prototype,
  }[element.tagName] || HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
  act(() => {
    element.dispatchEvent(new Event(element.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
}

export const keyDown = (key, options = {}) =>
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...options }));
  });

// Lets finished (mock) network replies run and React draw the result.
export const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

export const buttonByText = (text, root = document) =>
  [...root.querySelectorAll("button")].find((button) => button.textContent.trim() === text);

export const fieldByLabel = (text) => {
  const label = [...document.querySelectorAll("label")].find((item) =>
    item.textContent.replace("*", "").trim().startsWith(text)
  );
  return label ? document.getElementById(label.htmlFor) : null;
};

export const dialog = () => document.querySelector('[role="dialog"]');

// ---------------------------------------------------------------------------------------------------------------
// Added for the No Due Certificate tests. Everything above this line is unchanged.
// ---------------------------------------------------------------------------------------------------------------

// A sign-in token that the app accepts: the app reads only its expiry (the server checks the rest).
// A negative number makes a token that has expired.
export function fakeToken(secondsFromNow = 3600) {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + secondsFromNow }));
  return ["header", payload, "signature"].join(".");
}

// What axios rejects with when the server answers with an error status.
export const apiError = (status, data) => Object.assign(new Error("request failed"), { response: { status, data } });

// Call once at the top of a test file, after its own afterEach(cleanup). Any console.error or console.warn during a
// test (a React key warning, a state change outside act, a bad DOM nesting) then fails that test.
export function failOnConsoleProblems() {
  let spies = [];
  beforeEach(() => {
    spies = ["error", "warn"].map((name) => jest.spyOn(console, name).mockImplementation(() => {}));
  });
  afterEach(() => {
    const problems = spies.flatMap((spy) => spy.mock.calls.map((args) => args.map(String).join(" ")));
    spies.forEach((spy) => spy.mockRestore());
    expect(problems).toEqual([]);
  });
}

// The tick box whose label contains `text` (a tick box sits inside its label, so fieldByLabel cannot find it).
export const checkboxByLabel = (text) => {
  const label = [...document.querySelectorAll("label")].find((item) => item.textContent.includes(text));
  return label ? label.querySelector('input[type="checkbox"]') : null;
};

// The words and limits the server sends with every certificate view (see the backend's config/noDueCertificateTypes.js).
const FD_LABELS = {
  title: "FD No Due Certificate",
  recordNumber: "FD No",
  date: "Closure Date",
  dateNoun: "closure date",
  startNoun: "deposit date",
  amount: "Closure / Maturity Amount (₹)",
  amountNoun: "closure amount",
  address: "Depositor Address",
};
const LOAN_LABELS = {
  title: "Loan No Due Certificate",
  recordNumber: "Loan No",
  date: "Settlement Date",
  dateNoun: "settlement date",
  startNoun: "loan date",
  amount: "Total Amount Paid (₹)",
  amountNoun: "total amount paid",
  address: "Customer Address",
  confirmRepaid: "I confirm this loan is fully repaid and the balance is zero",
};
const LIMITS = { amountMax: 100000000000, addressMax: 250 };
const RECORDS = {
  FD: { receiptNo: "RPD/FD/1002", number: "FD-500", name: "Test Depositor", startDate: "2025-12-01T00:00:00.000Z" },
  LOAN: { receiptNo: "RPD/L/1002", number: "L-77", name: "Test Borrower", startDate: "2025-12-01T00:00:00.000Z", loanAmount: 250000 },
};

// A certificate as the server saves and sends it (`current` in the view). Change what a test needs with `overrides`.
export const issuedCertificate = (certificateNo = "RPD/FD/NDC/1005", overrides = {}) => ({
  certificateNo,
  closureDate: "2026-12-05T00:00:00.000Z",
  closureAmount: 115000,
  address: "9 New Street",
  issuedAt: "2026-12-05T04:30:00.000Z",
  ...overrides,
});

// The view the server sends when the dialog opens and after every action: the record, its certificate (or null),
// and the words and limits to show. `type` is "FD" or "LOAN"; `record` overrides parts of the record.
export function certificateView({ type = "FD", id = "rec1", certificate = null, record = {} } = {}) {
  const isLoan = type === "LOAN";
  return {
    certificateNo: certificate ? certificate.certificateNo : null,
    closureDate: certificate?.closureDate ?? null,
    record: { ...RECORDS[type], id, ...record },
    current: certificate,
    suggestedAddress: isLoan ? "7 Loan Street" : "9 New Street",
    labels: isLoan ? LOAN_LABELS : FD_LABELS,
    limits: LIMITS,
  };
}
