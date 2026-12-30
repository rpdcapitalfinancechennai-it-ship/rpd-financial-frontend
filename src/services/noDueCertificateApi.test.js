import axios from "axios";
import { API } from "../api";
import {
  certificatePdfUrl,
  deleteCertificate,
  editCertificate,
  issueCertificate,
  loadCertificate,
  openPdf,
  readApiError,
} from "./noDueCertificateApi";
import { apiError, fakeToken } from "../testUtils";

// These tests use the real axios. Only its last step, the network, is replaced by a recorder. So they see what would
// really be sent: the method, the full address, the headers and the body. (The other test files replace axios.)
jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));

const details = { closureDate: "2026-12-05", closureAmount: "115000", address: "9 New Street" };
const address = `${API}/fd/rec1/no-due-certificate`;

// The three calls that change something, each as a function that sends it.
const CHANGES = [
  ["issue", () => issueCertificate("FD", "rec1", details)],
  ["edit", () => editCertificate("FD", "rec1", { certificateNo: "RPD/FD/NDC/1005", closureDate: "2026-12-07", closureAmount: "1" })],
  ["delete", () => deleteCertificate("FD", "rec1", "RPD/FD/NDC/1005")],
];

let requests; // what the app sent, in order
let reply; // what the fake server answers with

beforeEach(() => {
  requests = [];
  reply = { status: 200, data: { certificateNo: "RPD/FD/NDC/1005" } };
  localStorage.clear();
  window.open = jest.fn();
  axios.defaults.adapter = async (config) => {
    requests.push({
      method: config.method,
      url: axios.getUri(config),
      authorization: config.headers.get("Authorization"),
      body: config.data === undefined ? undefined : JSON.parse(config.data),
    });
    if (reply.status >= 400) throw apiError(reply.status, reply.data);
    return { data: reply.data, status: reply.status, statusText: "", headers: {}, config };
  };
});

afterEach(() => localStorage.clear());

describe("noDueCertificateApi: what is sent", () => {
  it("reads with a GET, with the sign-in header", async () => {
    const token = fakeToken();
    localStorage.setItem("token", token);
    const view = await loadCertificate("FD", "rec1");

    expect(view).toEqual({ certificateNo: "RPD/FD/NDC/1005" });
    expect(requests).toEqual([{ method: "get", url: address, authorization: `Bearer ${token}`, body: undefined }]);
  });

  it("sends no sign-in header to read when nobody is signed in", async () => {
    await loadCertificate("FD", "rec1");
    expect(requests[0].authorization).toBeUndefined();
  });

  it("sends no sign-in header to read with a token that has expired", async () => {
    localStorage.setItem("token", fakeToken(-60));
    await loadCertificate("FD", "rec1");
    expect(requests[0].authorization).toBeUndefined();
  });

  it("uses the loan address for a loan", async () => {
    await loadCertificate("LOAN", "loan9");
    expect(requests[0].url).toBe(`${API}/loan/loan9/no-due-certificate`);
  });

  it("issues with a POST: the details as JSON, with the sign-in header", async () => {
    const token = fakeToken();
    localStorage.setItem("token", token);
    reply = { status: 201, data: { certificateNo: "RPD/FD/NDC/1005" } };
    await issueCertificate("FD", "rec1", details);

    expect(requests).toEqual([{ method: "post", url: address, authorization: `Bearer ${token}`, body: details }]);
  });

  it("tells a new certificate (201) from one that already existed (200)", async () => {
    reply = { status: 201, data: { certificateNo: "RPD/FD/NDC/1005" } };
    expect(await issueCertificate("FD", "rec1", details)).toEqual({ view: reply.data, created: true });

    reply = { status: 200, data: { certificateNo: "RPD/FD/NDC/1005" } };
    expect(await issueCertificate("FD", "rec1", details)).toEqual({ view: reply.data, created: false });
  });

  it("edits with a PUT (never a PATCH: the server's CORS rules would block it), with the sign-in header", async () => {
    const token = fakeToken();
    localStorage.setItem("token", token);
    const body = { certificateNo: "RPD/FD/NDC/1005", closureDate: "2026-12-07", closureAmount: "116000" };
    const view = await editCertificate("FD", "rec1", body);

    expect(view).toEqual({ certificateNo: "RPD/FD/NDC/1005" });
    expect(requests).toEqual([{ method: "put", url: address, authorization: `Bearer ${token}`, body }]);
  });

  it("deletes with a DELETE: the number goes in the query, not in a body, with the sign-in header", async () => {
    const token = fakeToken();
    localStorage.setItem("token", token);
    await deleteCertificate("FD", "rec1", "RPD/FD/NDC/1005");

    expect(requests).toHaveLength(1);
    const [sent] = requests;
    expect(sent.method).toBe("delete");
    expect(sent.authorization).toBe(`Bearer ${token}`);
    expect(sent.body).toBeUndefined();
    const [path, query] = sent.url.split("?");
    expect(path).toBe(address);
    expect(new URLSearchParams(query).get("certificateNo")).toBe("RPD/FD/NDC/1005");
  });

  it.each(CHANGES)("sends no sign-in header for %s when nobody is signed in", async (_name, send) => {
    await send();
    expect(requests[0].authorization).toBeUndefined();
  });

  it.each(CHANGES)("sends no sign-in header for %s with a token that has expired", async (_name, send) => {
    localStorage.setItem("token", fakeToken(-60));
    await send();
    expect(requests[0].authorization).toBeUndefined();
  });

  it("gives the address of the certificate PDF, and opens it in a new tab", () => {
    expect(certificatePdfUrl("FD", "rec1")).toBe(`${address}/pdf`);
    expect(certificatePdfUrl("LOAN", "loan9")).toBe(`${API}/loan/loan9/no-due-certificate/pdf`);
    openPdf(`${address}/pdf`);
    expect(window.open).toHaveBeenCalledWith(`${address}/pdf`, "_blank", "noopener,noreferrer");
  });
});

describe("noDueCertificateApi: what comes back", () => {
  it("turns a server refusal into a status, a message and the messages for single boxes", async () => {
    reply = {
      status: 400,
      data: { error: "Please correct the highlighted fields.", fields: { closureAmount: "Enter the closure amount." } },
    };
    const error = await issueCertificate("FD", "rec1", details).catch((caught) => caught);

    expect(readApiError(error)).toEqual({
      status: 400,
      message: "Please correct the highlighted fields.",
      fields: { closureAmount: "Enter the closure amount." },
    });
  });

  it("shows the server's own words for a 409", async () => {
    reply = { status: 409, data: { error: "This certificate was changed by someone else. Close this window, reload the report and try again." } };
    const error = await deleteCertificate("FD", "rec1", "RPD/FD/NDC/1005").catch((caught) => caught);

    expect(readApiError(error)).toEqual({
      status: 409,
      message: "This certificate was changed by someone else. Close this window, reload the report and try again.",
      fields: {},
    });
  });

  it("uses its own words for a 401, whatever the server says", async () => {
    reply = { status: 401, data: { error: "jwt expired" } };
    const error = await editCertificate("FD", "rec1", {}).catch((caught) => caught);

    expect(readApiError(error)).toEqual({
      status: 401,
      message: "Your sign-in has expired. Please sign in again.",
      fields: {},
    });
  });

  it("says that the server could not be reached when there is no answer", () => {
    expect(readApiError(new Error("Network Error"))).toEqual({
      status: 0,
      message: "Could not reach the server. Check the internet connection and try again.",
      fields: {},
    });
  });

  it("has a plain sentence for an error with no message", () => {
    expect(readApiError(apiError(500, undefined))).toEqual({
      status: 500,
      message: "Something went wrong. Please try again.",
      fields: {},
    });
    expect(readApiError(apiError(502, {}))).toMatchObject({ message: "Something went wrong. Please try again." });
  });
});
