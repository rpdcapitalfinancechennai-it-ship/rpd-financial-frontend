import axios from "axios";
import { API } from "../api";
import { getValidToken } from "../hooks/useAuthToken";

// Every call about a No Due Certificate goes through this file: the addresses, the sign-in header and the way
// an error is read are written once. The rules themselves (what is valid, which number comes next) live on the
// server. This file only carries them.
//
//   GET    /:id/no-due-certificate        the certificate, with the words and limits the screen uses   signed in
//   POST   /:id/no-due-certificate        issue                                                        signed in
//   PUT    /:id/no-due-certificate        edit the closure date, amount and address                    signed in
//   DELETE /:id/no-due-certificate        delete a wrong entry (?certificateNo=...)                    signed in
//   GET    /:id/no-due-certificate/pdf    the certificate as a PDF                                     open
//
// Only downloading stays open: it's opened as a plain link/new tab, which cannot send a sign-in header.

const certificateUrl = (recordType, recordId) => `${API}/${recordType.toLowerCase()}/${recordId}/no-due-certificate`;

// Issue, edit and delete need a signed-in user; the token comes from the same place the route guards use.
function signedIn() {
  const token = getValidToken();
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
}

export const certificatePdfUrl = (recordType, recordId) => `${certificateUrl(recordType, recordId)}/pdf`;

export const openPdf = (url) => window.open(url, "_blank", "noopener,noreferrer");

// The view of one record: its certificate (`current` is null when there is none) and the words and limits to use.
export const loadCertificate = async (recordType, recordId) =>
  (await axios.get(certificateUrl(recordType, recordId), signedIn())).data;

// Resolves to { view, created }. `created` is false when the record already had a certificate: nothing changed.
export async function issueCertificate(recordType, recordId, details) {
  const { data, status } = await axios.post(certificateUrl(recordType, recordId), details, signedIn());
  return { view: data, created: status === 201 };
}

// `body` is { certificateNo, closureDate, closureAmount, address }: the number on screen, so the server can refuse a stale edit.
export const editCertificate = async (recordType, recordId, body) =>
  (await axios.put(certificateUrl(recordType, recordId), body, signedIn())).data;

// Soft delete. `certificateNo` is the number on screen, so the server can refuse a stale delete.
export const deleteCertificate = async (recordType, recordId, certificateNo) =>
  (await axios.delete(certificateUrl(recordType, recordId), { ...signedIn(), params: { certificateNo } })).data;

// A failed request in words for staff: { status, message, fields }. `fields` maps a field name to its message.
export function readApiError(error) {
  if (!error.response) {
    return { status: 0, fields: {}, message: "Could not reach the server. Check the internet connection and try again." };
  }
  const { status, data } = error.response;
  if (status === 401) {
    return { status, fields: {}, message: "Your sign-in has expired. Please sign in again." };
  }
  return { status, fields: data?.fields || {}, message: data?.error || "Something went wrong. Please try again." };
}
