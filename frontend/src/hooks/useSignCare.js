import axios from "axios";
import { API_BASE_URL } from "../config/api";

export async function initiateAadhaarKyc({
  customerId = null,
  bookingId = null,
  usingAadhaar = true,
  mobileNumber = "",
  redirectUrl = null,
  returnUrl = null,
  docs = ["ADHAR"],
  forceReinitiate = false,
} = {}) {
  const { data } = await axios.post(`${API_BASE_URL}/kyc/aadhaar/initiate`, {
    customerId,
    bookingId,
    usingAadhaar,
    mobileNumber,
    redirectUrl,
    returnUrl,
    docs,
    forceReinitiate,
  });
  return data;
}

export async function checkAadhaarSession(transactionId, refresh = false) {
  const { data } = await axios.get(
    `${API_BASE_URL}/kyc/aadhaar/session/${encodeURIComponent(transactionId)}`,
    { params: refresh ? { refresh: "true" } : {} }
  );
  return data;
}

export async function checkAadhaarByRequestId(requestId, refresh = false) {
  const { data } = await axios.get(
    `${API_BASE_URL}/kyc/aadhaar/request/${encodeURIComponent(requestId)}`,
    { params: refresh ? { refresh: "true" } : {} }
  );
  return data;
}

export async function getCustomerAadhaarStatus(customerId, refresh = false) {
  const { data } = await axios.get(
    `${API_BASE_URL}/kyc/aadhaar/customer/${encodeURIComponent(customerId)}`,
    { params: refresh ? { refresh: "true" } : {} }
  );
  return data;
}

export async function initiateEsign({
  bookingId,
  fuel_out_liters,
  km_in,
  returnUrl = null,
  forceReinitiate = false,
}) {
  const { data } = await axios.post(`${API_BASE_URL}/esign/initiate`, {
    bookingId,
    fuel_out_liters,
    km_in,
    returnUrl,
    forceReinitiate,
  });
  return data;
}

export async function checkEsignStatus(bookingId, refresh = false) {
  const { data } = await axios.get(
    `${API_BASE_URL}/esign/status/${encodeURIComponent(bookingId)}`,
    { params: refresh ? { refresh: "true" } : {} }
  );
  return data;
}

export async function resendEsignInvitation(bookingId) {
  const { data } = await axios.post(
    `${API_BASE_URL}/esign/resend/${encodeURIComponent(bookingId)}`
  );
  return data;
}
