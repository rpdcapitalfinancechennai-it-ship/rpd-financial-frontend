import axios from "axios";
import Report from "./Report";
import { API } from "../api";
import { buttonByText, cleanup, click, dialog, fieldByLabel, keyDown, render, settle, type } from "../testUtils";

jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn() }));

const labels = {
  title: "FD No Due Certificate",
  recordNumber: "FD No",
  date: "Closure Date",
  amount: "Closure / Maturity Amount (₹)",
  address: "Depositor Address",
};
const limits = { amountMax: 100000000000, addressMax: 250, reasonMin: 5, reasonMax: 200 };
const rows = [
  { _id: "a1", receiptNo: "RPD/FD/1001", accountNo: "FD-1", createdAt: "2026-12-01T05:00:00.000Z" },
  { _id: "b2", receiptNo: "RPD/FD/1002", accountNo: "FD-2", createdAt: "2026-12-02T05:00:00.000Z", certificateNo: "RPD/FD/NDC/1001" },
];
const viewOf = (id, receiptNo, certificateNo) => ({
  certificateNo,
  closureDate: certificateNo ? "2026-12-05T00:00:00.000Z" : null,
  record: { id, receiptNo, number: "FD-1", name: "Test Depositor", startDate: "2025-12-01T00:00:00.000Z" },
  current: certificateNo
    ? { certificateNo, closureDate: "2026-12-05T00:00:00.000Z", closureAmount: 115000, address: "9 New Street", issuedAt: "2026-12-05T04:30:00.000Z" }
    : null,
  suggestedAddress: "",
  history: [],
  labels,
  limits,
});

beforeEach(() => {
  jest.resetAllMocks();
  window.open = jest.fn();
  axios.get.mockImplementation((url) =>
    Promise.resolve({ data: url.endsWith("/report") ? rows : viewOf(url.includes("/a1/") ? "a1" : "b2", url.includes("/a1/") ? "RPD/FD/1001" : "RPD/FD/1002", url.includes("/a1/") ? null : "RPD/FD/NDC/1001") })
  );
});

afterEach(cleanup);

const loadFdReport = async () => {
  render(<Report />);
  type(document.querySelector(".form-row select"), "FD");
  const [start, end] = document.querySelectorAll(".form-row input[type=date]");
  type(start, "2026-12-01");
  type(end, "2026-12-31");
  click(buttonByText("Get Report"));
  await settle();
};
const row = (receiptNo) => [...document.querySelectorAll("tbody tr")].find((tr) => tr.textContent.includes(receiptNo));

describe("Report: certificate buttons", () => {
  it("offers Issue for a record without a certificate, and Download plus Correct or cancel for one with", async () => {
    await loadFdReport();
    expect(buttonByText("Issue No Due Certificate", row("RPD/FD/1001"))).toBeDefined();
    expect(buttonByText("Download Certificate", row("RPD/FD/1001"))).toBeUndefined();
    expect(buttonByText("Download Certificate", row("RPD/FD/1002"))).toBeDefined();
    expect(buttonByText("Correct or cancel certificate", row("RPD/FD/1002"))).toBeDefined();
    expect(buttonByText("Issue No Due Certificate", row("RPD/FD/1002"))).toBeUndefined();
  });

  it("downloads the active certificate without opening a dialog", async () => {
    await loadFdReport();
    click(buttonByText("Download Certificate", row("RPD/FD/1002")));
    expect(window.open).toHaveBeenCalledWith(`${API}/fd/b2/no-due-certificate/pdf`, "_blank", "noopener,noreferrer");
    expect(dialog()).toBeNull();
  });

  it("opens the dialog for the clicked row, and the row changes when a certificate is issued", async () => {
    await loadFdReport();
    click(buttonByText("Issue No Due Certificate", row("RPD/FD/1001")));
    await settle();
    expect(axios.get).toHaveBeenCalledWith(`${API}/fd/a1/no-due-certificate`);

    type(fieldByLabel("Closure Date"), "2026-12-05");
    type(fieldByLabel("Closure / Maturity Amount"), "115000");
    axios.post.mockResolvedValue({ status: 201, data: viewOf("a1", "RPD/FD/1001", "RPD/FD/NDC/1002") });
    click(buttonByText("Issue certificate", dialog()));
    await settle();
    keyDown("Escape");

    expect(dialog()).toBeNull();
    expect(buttonByText("Issue No Due Certificate", row("RPD/FD/1001"))).toBeUndefined();
    expect(buttonByText("Download Certificate", row("RPD/FD/1001"))).toBeDefined();
    expect(buttonByText("Correct or cancel certificate", row("RPD/FD/1001"))).toBeDefined();
  });

  it("puts a row back to Issue when its certificate is cancelled", async () => {
    await loadFdReport();
    click(buttonByText("Correct or cancel certificate", row("RPD/FD/1002")));
    await settle();
    click(buttonByText("Cancel certificate", dialog()));
    type(fieldByLabel("Reason"), "Customer kept the deposit");
    axios.post.mockResolvedValue({ data: viewOf("b2", "RPD/FD/1002", null) });
    click(buttonByText("Cancel certificate", dialog().querySelector("form")));
    await settle();
    keyDown("Escape");

    expect(buttonByText("Issue No Due Certificate", row("RPD/FD/1002"))).toBeDefined();
    expect(buttonByText("Download Certificate", row("RPD/FD/1002"))).toBeUndefined();
  });
});
