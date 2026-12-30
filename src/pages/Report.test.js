import { MemoryRouter, Route, Routes } from "react-router-dom";
import axios from "axios";
import Report from "./Report";
import ProtectedRoute from "../components/ProtectedRoute";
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

// What the report sends: FD row b2 and loan row l2 have a certificate (certificateNo); the others have none.
const fdRows = [
  { _id: "a1", receiptNo: "RPD/FD/1001", accountNo: "1001", createdAt: "2026-12-01T05:00:00.000Z" },
  { _id: "b2", receiptNo: "RPD/FD/1002", accountNo: "1002", createdAt: "2026-12-02T05:00:00.000Z", certificateNo: "RPD/FD/NDC/1001" },
];
const loanRows = [
  { _id: "l1", receiptNo: "RPD/L/2001", loanNo: "7001", createdAt: "2026-12-01T05:00:00.000Z" },
  { _id: "l2", receiptNo: "RPD/L/2002", loanNo: "7002", createdAt: "2026-12-02T05:00:00.000Z", certificateNo: "RPD/L/NDC/1001" },
];
const chitRows = [{ _id: "c1", receiptNo: "RPD/C/3001", chitGroup: "CH-1", createdAt: "2026-12-01T05:00:00.000Z" }];

// What the server says about one record when the dialog asks (and after each action).
const viewOf = (recordType, id, receiptNo, certificateNo) =>
  certificateView({
    type: recordType,
    id,
    record: { receiptNo },
    certificate: certificateNo ? issuedCertificate(certificateNo) : null,
  });
const fdViews = () => ({
  a1: viewOf("FD", "a1", "RPD/FD/1001", null),
  b2: viewOf("FD", "b2", "RPD/FD/1002", "RPD/FD/NDC/1001"),
});

// The server of these tests: the report rows, and the view of each record (found by its id) when the dialog asks.
const serve = (rows, views = {}) =>
  axios.get.mockImplementation((url) => {
    if (url.endsWith("/report")) return Promise.resolve({ data: rows });
    const id = url.split("/").slice(-2, -1)[0]; // .../fd/<id>/no-due-certificate
    return Promise.resolve({ data: views[id] });
  });

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear(); // nobody is signed in: the certificate calls carry no header
  window.open = jest.fn();
  window.confirm = jest.fn();
  window.alert = jest.fn();
});

afterEach(() => {
  cleanup();
  // Nothing in the certificate flow may use the browser's pop-ups.
  expect(window.confirm).not.toHaveBeenCalled();
  expect(window.alert).not.toHaveBeenCalled();
});

failOnConsoleProblems();

const loadReport = async (kind, page = <Report />) => {
  render(page);
  type(document.querySelector(".form-row select"), kind);
  const [start, end] = document.querySelectorAll(".form-row input[type=date]");
  type(start, "2026-12-01");
  type(end, "2026-12-31");
  click(buttonByText("Get Report"));
  await settle();
};
const row = (receiptNo) => [...document.querySelectorAll("tbody tr")].find((tr) => tr.textContent.includes(receiptNo));
const rowButtons = (receiptNo) =>
  [...row(receiptNo).querySelectorAll(".row-actions-menu button")].map((button) => button.textContent.trim());
const rowNodes = () => [...document.querySelectorAll("tbody tr")];
const viewReads = () => axios.get.mock.calls.filter(([url]) => url.endsWith("/no-due-certificate"));

// Presses a button the way a person does: the focus goes to the button first, then the click.
const pressRowButton = async (button) => {
  button.focus();
  click(button);
  await settle();
};
const press = async (name) => {
  click(buttonByText(name, dialog()));
  await settle();
};
const closeDialog = () => press("Close");
const heading = () => dialog().querySelector(".dialog-heading").textContent;

describe("Report: certificate buttons", () => {
  it("offers Issue only for a record without a certificate, and Download, Edit and Delete for one with", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");

    expect(rowButtons("RPD/FD/1001")).toEqual(["Issue No Due Certificate"]);
    expect(rowButtons("RPD/FD/1002")).toEqual(["Download Certificate", "Edit", "Delete"]);
    [...document.querySelectorAll(".row-actions-menu button")].forEach((button) =>
      expect(button.classList.contains("row-action")).toBe(true)
    );
    expect(buttonByText("Delete", row("RPD/FD/1002")).classList.contains("row-action-danger")).toBe(true);
    expect(buttonByText("Edit", row("RPD/FD/1002")).classList.contains("row-action-danger")).toBe(false);
  });

  it("gives every certificate button its own accessible name, and each name starts with the words on the button", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");

    const buttons = [...document.querySelectorAll(".row-actions-menu button")];
    const names = buttons.map((button) => button.getAttribute("aria-label"));
    expect(names).toEqual([
      "Issue No Due Certificate for FD 1001",
      "Download Certificate for FD 1002",
      "Edit certificate for FD 1002",
      "Delete certificate for FD 1002",
    ]);
    expect(new Set(names).size).toBe(names.length);
    buttons.forEach((button, index) => expect(names[index].toLowerCase().startsWith(button.textContent.trim().toLowerCase())).toBe(true));
  });

  it("keeps the certificate buttons under More actions, and the receipt download as it was", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");

    const more = row("RPD/FD/1002").querySelector(".btn-more-actions");
    const menu = row("RPD/FD/1002").querySelector(".row-actions-menu");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(menu.classList.contains("open")).toBe(false);
    click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(menu.classList.contains("open")).toBe(true);

    click(buttonByText("Download PDF", row("RPD/FD/1002")));
    expect(window.open).toHaveBeenCalledWith(`${API}/fd/b2/pdf`, "_blank", "noopener,noreferrer");
  });

  it("downloads the certificate without opening a dialog or asking the server anything", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");
    click(buttonByText("Download Certificate", row("RPD/FD/1002")));

    expect(window.open).toHaveBeenCalledWith(`${API}/fd/b2/no-due-certificate/pdf`, "_blank", "noopener,noreferrer");
    expect(dialog()).toBeNull();
    expect(viewReads()).toHaveLength(0);
  });

  it("leaves chit rows as they were: Download PDF only, no certificate buttons", async () => {
    serve(chitRows);
    await loadReport("CHIT");

    const buttons = [...row("RPD/C/3001").querySelectorAll("button")].map((button) => button.textContent.trim());
    expect(buttons).toEqual(["Download PDF"]);
    expect(row("RPD/C/3001").querySelector(".row-actions-menu")).toBeNull();
    click(buttonByText("Download PDF", row("RPD/C/3001")));
    expect(window.open).toHaveBeenCalledWith(`${API}/chit/c1/pdf`, "_blank", "noopener,noreferrer");
    expect(dialog()).toBeNull();
  });
});

describe("Report: issue", () => {
  it("opens for the clicked row, and after saving the row offers Download, Edit and Delete", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");
    const rowsBefore = rowNodes();

    await pressRowButton(buttonByText("Issue No Due Certificate", row("RPD/FD/1001")));
    expect(axios.get).toHaveBeenCalledWith(`${API}/fd/a1/no-due-certificate`, {});
    expect(heading()).toBe("Issue certificate");

    type(fieldByLabel("Closure Date"), "2026-12-05");
    type(fieldByLabel("Closure / Maturity Amount"), "115000");
    axios.post.mockResolvedValue({ status: 201, data: viewOf("FD", "a1", "RPD/FD/1001", "RPD/FD/NDC/1002") });
    await press("Issue certificate");

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      `${API}/fd/a1/no-due-certificate`,
      { closureDate: "2026-12-05", closureAmount: "115000", address: "9 New Street" },
      {}
    );
    expect(dialog().textContent).toContain("Certificate issued.");
    expect(dialog().textContent).toContain("RPD/FD/NDC/1002");

    await closeDialog();
    expect(dialog()).toBeNull();
    expect(rowButtons("RPD/FD/1001")).toEqual(["Download Certificate", "Edit", "Delete"]);
    expect(rowButtons("RPD/FD/1002")).toEqual(["Download Certificate", "Edit", "Delete"]);

    // The rows keep their place in the page: updating one row does not rebuild the table (stable keys).
    expect(rowNodes().every((node, index) => node === rowsBefore[index])).toBe(true);
    // The Issue button that opened the dialog is gone, so the focus goes to the row's first certificate button,
    // not to the top of the page.
    expect(document.activeElement).toBe(buttonByText("Download Certificate", row("RPD/FD/1001")));
    expect(viewReads()).toHaveLength(1);

    click(buttonByText("Download Certificate", row("RPD/FD/1001")));
    expect(window.open).toHaveBeenCalledWith(`${API}/fd/a1/no-due-certificate/pdf`, "_blank", "noopener,noreferrer");
  });

  it("leaves the row as it is when the server refuses, and the focus comes back to the button", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");
    const issue = buttonByText("Issue No Due Certificate", row("RPD/FD/1001"));
    await pressRowButton(issue);

    axios.post.mockRejectedValue(
      apiError(400, { error: "Please correct the highlighted fields.", fields: { closureAmount: "Enter the closure amount." } })
    );
    await press("Issue certificate");
    expect(dialog().textContent).toContain("Enter the closure amount.");
    await closeDialog();

    expect(rowButtons("RPD/FD/1001")).toEqual(["Issue No Due Certificate"]);
    expect(document.activeElement).toBe(issue);
  });

  it("works for a loan: the loan's address, the 'fully repaid' box, and the loan's own words", async () => {
    serve(loanRows, {
      l1: viewOf("LOAN", "l1", "RPD/L/2001", null),
      l2: viewOf("LOAN", "l2", "RPD/L/2002", "RPD/L/NDC/1001"),
    });
    await loadReport("LOAN");

    expect(rowButtons("RPD/L/2001")).toEqual(["Issue No Due Certificate"]);
    expect(rowButtons("RPD/L/2002")).toEqual(["Download Certificate", "Edit", "Delete"]);
    expect(row("RPD/L/2002").querySelector('[aria-label="Edit certificate for LOAN 7002"]')).not.toBeNull();

    await pressRowButton(buttonByText("Issue No Due Certificate", row("RPD/L/2001")));
    expect(axios.get).toHaveBeenCalledWith(`${API}/loan/l1/no-due-certificate`, {});
    expect(dialog().textContent).toContain("I confirm this loan is fully repaid and the balance is zero");

    type(fieldByLabel("Settlement Date"), "2026-12-05");
    type(fieldByLabel("Total Amount Paid"), "250000");
    click(checkboxByLabel("fully repaid"));
    axios.post.mockResolvedValue({ status: 201, data: viewOf("LOAN", "l1", "RPD/L/2001", "RPD/L/NDC/1002") });
    await press("Issue certificate");

    expect(axios.post).toHaveBeenCalledWith(
      `${API}/loan/l1/no-due-certificate`,
      { closureDate: "2026-12-05", closureAmount: "250000", address: "7 Loan Street", loanFullyRepaid: true },
      {}
    );
    await closeDialog();
    expect(rowButtons("RPD/L/2001")).toEqual(["Download Certificate", "Edit", "Delete"]);
    click(buttonByText("Download Certificate", row("RPD/L/2001")));
    expect(window.open).toHaveBeenCalledWith(`${API}/loan/l1/no-due-certificate/pdf`, "_blank", "noopener,noreferrer");
  });
});

describe("Report: edit", () => {
  it("opens with the certificate as the server has it now, saves under the same number, and the row keeps its buttons", async () => {
    // The report row says certificate 1001, but the server now holds 1007: the dialog goes by the server.
    serve(fdRows, { ...fdViews(), b2: viewOf("FD", "b2", "RPD/FD/1002", "RPD/FD/NDC/1007") });
    await loadReport("FD");
    const rowsBefore = rowNodes();
    const edit = buttonByText("Edit", row("RPD/FD/1002"));

    await pressRowButton(edit);
    expect(axios.get).toHaveBeenCalledWith(`${API}/fd/b2/no-due-certificate`, {});
    expect(heading()).toBe("Edit certificate");
    expect(fieldByLabel("Closure Date").value).toBe("2026-12-05");
    expect(fieldByLabel("Closure / Maturity Amount").value).toBe("115000");

    type(fieldByLabel("Closure / Maturity Amount"), "116000");
    axios.put.mockResolvedValue({
      status: 200,
      data: viewOf("FD", "b2", "RPD/FD/1002", "RPD/FD/NDC/1007"),
    });
    await press("Save changes");

    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(axios.put).toHaveBeenCalledWith(
      `${API}/fd/b2/no-due-certificate`,
      { certificateNo: "RPD/FD/NDC/1007", closureDate: "2026-12-05", closureAmount: "116000", address: "9 New Street" },
      {}
    );
    expect(dialog().textContent).toContain("Certificate updated.");
    keyDown("Escape");
    await settle();

    expect(dialog()).toBeNull();
    expect(rowButtons("RPD/FD/1002")).toEqual(["Download Certificate", "Edit", "Delete"]);
    expect(rowNodes().every((node, index) => node === rowsBefore[index])).toBe(true);
    expect(document.activeElement).toBe(edit); // the button that opened the dialog is still there: the focus returns to it
  });
});

describe("Report: delete", () => {
  it("asks first, and after deleting the row is back to Issue with the focus on the new Issue button", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");

    await pressRowButton(buttonByText("Delete", row("RPD/FD/1002")));
    expect(axios.get).toHaveBeenCalledWith(`${API}/fd/b2/no-due-certificate`, {});
    expect(heading()).toBe("Delete this certificate?");
    expect(dialog().textContent).toContain("Number RPD/FD/NDC/1001 will never be used again.");
    expect(document.activeElement).toBe(buttonByText("Keep certificate", dialog()));
    expect(axios.delete).not.toHaveBeenCalled();

    axios.delete.mockResolvedValue({ status: 200, data: viewOf("FD", "b2", "RPD/FD/1002", null) });
    await press("Delete certificate");

    expect(axios.delete).toHaveBeenCalledTimes(1);
    expect(axios.delete).toHaveBeenCalledWith(`${API}/fd/b2/no-due-certificate`, { params: { certificateNo: "RPD/FD/NDC/1001" } });
    expect(dialog().textContent).toContain("Certificate deleted.");
    await closeDialog();

    expect(dialog()).toBeNull();
    expect(rowButtons("RPD/FD/1002")).toEqual(["Issue No Due Certificate"]);
    expect(buttonByText("Download Certificate", row("RPD/FD/1002"))).toBeUndefined();
    // The Delete button that opened the dialog no longer exists: the focus goes to the row's new Issue button.
    expect(document.activeElement).toBe(buttonByText("Issue No Due Certificate", row("RPD/FD/1002")));
    expect(document.activeElement).not.toBe(document.body);
  });

  it("changes nothing when Keep certificate is pressed, and the focus comes back to Delete", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");
    const remove = buttonByText("Delete", row("RPD/FD/1002"));

    await pressRowButton(remove);
    await press("Keep certificate");

    expect(dialog()).toBeNull();
    expect(axios.delete).not.toHaveBeenCalled();
    expect(rowButtons("RPD/FD/1002")).toEqual(["Download Certificate", "Edit", "Delete"]);
    expect(document.activeElement).toBe(remove);
  });

  it("changes nothing when Esc is pressed on the question", async () => {
    serve(fdRows, fdViews());
    await loadReport("FD");

    await pressRowButton(buttonByText("Delete", row("RPD/FD/1002")));
    keyDown("Escape");
    await settle();

    expect(dialog()).toBeNull();
    expect(axios.delete).not.toHaveBeenCalled();
    expect(rowButtons("RPD/FD/1002")).toEqual(["Download Certificate", "Edit", "Delete"]);
  });

  it("lets the same record be issued again after a delete", async () => {
    const views = fdViews();
    serve(fdRows, views);
    await loadReport("FD");

    await pressRowButton(buttonByText("Delete", row("RPD/FD/1002")));
    views.b2 = viewOf("FD", "b2", "RPD/FD/1002", null); // the server now holds no certificate for it
    axios.delete.mockResolvedValue({ status: 200, data: views.b2 });
    await press("Delete certificate");
    await closeDialog();

    await pressRowButton(buttonByText("Issue No Due Certificate", row("RPD/FD/1002")));
    expect(heading()).toBe("Issue certificate");
    type(fieldByLabel("Closure Date"), "2026-12-06");
    type(fieldByLabel("Closure / Maturity Amount"), "118000");
    axios.post.mockResolvedValue({ status: 201, data: viewOf("FD", "b2", "RPD/FD/1002", "RPD/FD/NDC/1003") });
    await press("Issue certificate");
    expect(dialog().textContent).toContain("RPD/FD/NDC/1003"); // a NEW number, not the deleted 1001
    await closeDialog();

    expect(rowButtons("RPD/FD/1002")).toEqual(["Download Certificate", "Edit", "Delete"]);
  });
});

describe("Report: a row that is out of date", () => {
  it("Issue on a row whose record already has a certificate: says so, sends nothing, and the row corrects itself", async () => {
    // The report shows no certificate for a1, but someone issued one a moment ago.
    serve(fdRows, { ...fdViews(), a1: viewOf("FD", "a1", "RPD/FD/1001", "RPD/FD/NDC/1003") });
    await loadReport("FD");

    await pressRowButton(buttonByText("Issue No Due Certificate", row("RPD/FD/1001")));
    expect(dialog().textContent).toContain("This record already has a certificate (RPD/FD/NDC/1003), so nothing was changed.");
    expect(dialog().querySelector("form")).toBeNull();
    await closeDialog();

    expect(axios.post).not.toHaveBeenCalled();
    expect(viewReads()).toHaveLength(1); // one read: the dialog does not start loading again when the row changes
    expect(rowButtons("RPD/FD/1001")).toEqual(["Download Certificate", "Edit", "Delete"]);
    expect(document.activeElement).toBe(buttonByText("Download Certificate", row("RPD/FD/1001")));
  });

  it.each([
    ["Edit", "edit"],
    ["Delete", "delete"],
  ])("%s on a row whose certificate is gone: says so, sends nothing, and the row goes back to Issue", async (button) => {
    // The report still shows a certificate for b2, but someone deleted it a moment ago.
    serve(fdRows, { ...fdViews(), b2: viewOf("FD", "b2", "RPD/FD/1002", null) });
    await loadReport("FD");

    await pressRowButton(buttonByText(button, row("RPD/FD/1002")));
    expect(dialog().textContent).toContain("This record has no certificate now. Someone may have deleted it.");
    expect(dialog().querySelector("form")).toBeNull();
    await closeDialog();

    expect(axios.put).not.toHaveBeenCalled();
    expect(axios.delete).not.toHaveBeenCalled();
    expect(viewReads()).toHaveLength(1);
    expect(rowButtons("RPD/FD/1002")).toEqual(["Issue No Due Certificate"]);
    expect(document.activeElement).toBe(buttonByText("Issue No Due Certificate", row("RPD/FD/1002")));
  });

  it("puts the focus on the row's first certificate button when the browser did not focus the button that was pressed", async () => {
    // Safari does not focus a button when it is clicked, so the dialog has no opener to give the focus back to.
    serve(fdRows, fdViews());
    await loadReport("FD");

    click(buttonByText("Edit", row("RPD/FD/1002"))); // no focus() first
    await settle();
    await closeDialog();

    expect(document.activeElement).toBe(buttonByText("Download Certificate", row("RPD/FD/1002")));
  });
});

describe("Report: the sign-in ends while a certificate dialog is open", () => {
  it("sends the person to the sign-in page after a 401 and 'Sign in again', and leaves the page unlocked", async () => {
    localStorage.setItem("token", fakeToken());
    serve(fdRows, fdViews());
    const staffArea = (
      <MemoryRouter initialEntries={["/report"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/report" element={<ProtectedRoute><Report /></ProtectedRoute>} />
          <Route path="/login" element={<p id="sign-in-page">Staff sign-in</p>} />
        </Routes>
      </MemoryRouter>
    );
    await loadReport("FD", staffArea);

    await pressRowButton(buttonByText("Delete", row("RPD/FD/1002")));
    axios.delete.mockRejectedValue(apiError(401, { error: "jwt expired" }));
    await press("Delete certificate");
    expect(dialog().textContent).toContain("Your sign-in has expired. Please sign in again.");
    expect(document.getElementById("sign-in-page")).toBeNull(); // the message can be read first

    await press("Sign in again");

    expect(document.getElementById("sign-in-page")).not.toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(dialog()).toBeNull();
    expect(document.body.classList.contains("modal-open")).toBe(false);
    expect(document.getElementById("root").inert).toBe(false);
  });
});
