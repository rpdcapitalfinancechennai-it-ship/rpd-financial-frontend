import axios from "axios";
import { API } from "../api";
import { getValidToken } from "../hooks/useAuthToken";

// Every call about a No Due Certificate goes through this file: the addresses, the sign-in header and the way
// an error is read are written once. The rules themselves (what is valid, which number comes next) live on the
// server. This file only carries them.

const certificateUrl = (recordType, recordId) => `${API}/${recordType.toLowerCase()}/${recordId}/no-due-certificate`;

// Cancel and reissue need a signed-in user; the token comes from the same place the route guards use.
function signedIn() {
  const token = getValidToken();
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
}

export const certificatePdfUrl = (recordType, recordId) => `${certificateUrl(recordType, recordId)}/pdf`;

export const cancelledCertificatePdfUrl = (recordType, recordId, index) =>
  `${certificateUrl(recordType, recordId)}/history/${index}/pdf`;

export const openPdf = (url) => window.open(url, "_blank", "noopener,noreferrer");

// The certificate of one record, its history, and the words and limits the screen should use.
export const loadCertificate = async (recordType, recordId) =>
  (await axios.get(certificateUrl(recordType, recordId))).data;

// Resolves to { view, created }. `created` is false when the record already had a certificate: nothing changed.
export async function issueCertificate(recordType, recordId, details) {
  const { data, status } = await axios.post(certificateUrl(recordType, recordId), details, signedIn());
  return { view: data, created: status === 201 };
}

export const reissueCertificate = async (recordType, recordId, body) =>
  (await axios.post(`${certificateUrl(recordType, recordId)}/reissue`, body, signedIn())).data;

export const cancelCertificate = async (recordType, recordId, body) =>
  (await axios.post(`${certificateUrl(recordType, recordId)}/cancel`, body, signedIn())).data;

// A failed request in words for staff: { status, message, fields }. `fields` maps a field name to its message.
export function readApiError(error) {
  if (!error.response) {
    return { status: 0, fields: {}, message: "Could not reach the server. Check the internet connection and try again." };
  }
  const { status, data } = error.response;
  if (status === 401) {
    return { status, fields: {}, message: "Your sign-in has ended. Sign in again, then try once more." };
  }
  return { status, fields: data?.fields || {}, message: data?.error || "Something went wrong. Please try again." };
}
