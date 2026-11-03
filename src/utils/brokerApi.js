import axios from "axios";
import { StorageUtils } from "./StorageUtils";
import { notifyDataChanged } from "./dataRefreshEvents";
const sessionExpiredListeners = new Set();
export function onSessionExpired(listener) {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

export const apiError = (error) =>
  error?.response?.data?.error ||
  error?.response?.data?.message ||
  error?.message ||
  "Please try again.";
export async function apiRequest(
  url,
  method = "get",
  body,
  authenticated = false,
  options = {},
) {
  const session = authenticated ? await StorageUtils.getItem("userData") : null;
  const token =
    session?.token ||
    session?.data?.token ||
    session?.accessToken ||
    session?.data?.accessToken;
  if (authenticated && !token)
    throw new Error("Your session has expired. Please sign in again.");
  if (options.expectedSessionToken && options.expectedSessionToken !== token)
    throw new Error("Your account changed. Please try again.");
  try {
    const response = await axios({
      url,
      method,
      data: body,
      timeout: 30000,
      signal: options.signal,
      headers: token
        ? {
            Authorization: `Bearer ${token}`,
          }
        : {},
    });
    if (!response.data?.success)
      throw new Error(response.data?.error || "Unable to complete request");
    if (method.toLowerCase() !== "get") notifyDataChanged();
    return options.rawResponse ? response.data : response.data.data;
  } catch (error) {
    if (
      authenticated &&
      error?.response?.status === 401 &&
      !options.keepSessionOnUnauthorized
    ) {
      await StorageUtils.removeItem("userData");
      await StorageUtils.removeItem("brokerProfile");
      sessionExpiredListeners.forEach((listener) => listener(error?.response?.data?.error || "Your session has expired. Please sign in again."));
    }
    throw error;
  }
}
export async function saveSession(data) {
  const previous = await StorageUtils.getItem("userData");
  const session = {
    ...previous,
    ...data,
    token: data.token || previous?.token || previous?.data?.token,
  };
  await StorageUtils.setItem("userData", session);
  return session;
}
export function authDestination(data) {
  if (!data?.token) return "LoginScreen";
  if (data.isRegistrationComplete !== true) return "OtpScreen";
  return data.isCompanyProfileComplete === true
    ? "BottomTab"
    : "ProfileAddScreen";
}
