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

export async function initiatePublicAadhaarKyc({
  usingAadhaar = true,
  mobileNumber = "",
  returnUrl = null,
  docs = ["ADHAR"],
} = {}) {
  const { data } = await axios.post(`${API_BASE_URL}/kyc/aadhaar/public/initiate`, {
    usingAadhaar,
    mobileNumber,
    returnUrl,
    docs,
  });
  return data;
}

export async function checkPublicAadhaarSession(
  transactionId,
  requestId,
  refresh = false
) {
  const { data } = await axios.get(
    `${API_BASE_URL}/kyc/aadhaar/public/session/${encodeURIComponent(transactionId)}`,
    {
      params: {
        request_id: requestId,
        ...(refresh ? { refresh: "true" } : {}),
      },
    }
  );
  return data;
}

export async function checkPublicAadhaarByRequestId(requestId, refresh = false) {
  const { data } = await axios.get(
    `${API_BASE_URL}/kyc/aadhaar/public/request/${encodeURIComponent(requestId)}`,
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

/**
 * Fetches a protected asset (PDF or KYC image) from our backend proxy
 * (which logs audit access and streams signed Cloudinary or SignCare bytes)
 * and opens it cleanly in a new tab.
 */
export async function openAuthenticatedAsset(
  endpointPath,
  filename = "document",
  defaultMimeType = "application/octet-stream"
) {
  const tab = window.open("", "_blank");
  if (tab) {
    try {
      tab.document.title = `Loading ${filename}...`;
      tab.document.body.innerHTML =
        '<p style="font-family:system-ui,sans-serif;padding:24px;color:#555;">Loading document...</p>';
    } catch {
      // ignore cross-context errors
    }
  }

  try {
    const response = await axios.get(`${API_BASE_URL}${endpointPath}`, {
      responseType: "blob",
    });
    const contentType =
      response.headers?.["content-type"] || response.data?.type || defaultMimeType;
    const blob = new Blob([response.data], { type: contentType });
    const blobUrl = URL.createObjectURL(blob);

    if (tab && !tab.closed) {
      tab.location.replace(blobUrl);
    } else {
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }

    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    if (tab && !tab.closed) {
      tab.close();
    }
    let message = "Failed to load document";
    try {
      if (err?.response?.data instanceof Blob) {
        const text = await err.response.data.text();
        const parsed = JSON.parse(text);
        if (parsed?.message) message = parsed.message;
      } else if (err?.response?.data?.message) {
        message = err.response.data.message;
      }
    } catch {
      // keep default message
    }
    throw new Error(message);
  }
}

export async function openAuthenticatedPdf(endpointPath, filename = "document.pdf") {
  return openAuthenticatedAsset(endpointPath, filename, "application/pdf");
}
