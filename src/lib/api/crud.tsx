// import { resetLogoutPromptTimer } from "../context/admin";
import { Storage } from "../storage";
import { API, getRoute, pipe } from "./end_points";
import { useTenantStore } from "@/lib/store/tenantStore";
import { validateResponseTenant } from "@/lib/api/interceptors/responseInterceptor";
import { BACKEND_URL } from "./config";
// import { getAuthHeader } from "./auth";

const ROUTING_URL: string = BACKEND_URL;


// const ROUTING_URL = "http://102.211.186.58/api/v1/"
// Storage key for auth tokens (matches AuthContext)
const AUTH_TOKENS_KEY = 'auth_tokens';

/** Optional overrides for non-standard callers (e.g. ControlHub uses its own token + tenantId) */
export interface FetchOptions {
  token?: string;
  tenantId?: string;
  skipValidation?: boolean;
}

// Get access token from localStorage (used by AuthContext)
const getAccessTokenFromStorage = (): string | null => {
  try {
    if (typeof window === 'undefined') return null;
    
    const tokensJson = localStorage.getItem(AUTH_TOKENS_KEY);
    if (!tokensJson) return null;
    
    const tokens = JSON.parse(tokensJson);
    return tokens.token || tokens.access_token || null;
  } catch (err) {
    console.error('Failed to get access token from storage:', err);
    return null;
  }
};

// Get the correct token depending on whether it is a ControlHub (CH_) or client endpoint
const getTokenForEndpoint = (key: string): string | null => {
  if (key.startsWith("CH_")) {
    try {
      if (typeof window === 'undefined') return null;
      const tokensJson = localStorage.getItem('ch_tokens');
      if (!tokensJson) return null;
      const tokens = JSON.parse(tokensJson);
      return tokens.token || null;
    } catch {
      return null;
    }
  }
  return getAccessTokenFromStorage();
};

// First, let's create a function to refresh the token
const refreshAccessToken = async () => {
  try {
    // Get refresh token from cookies
    const refreshToken = document.cookie.replace(
      /(?:(?:^|.*;\s*)refreshToken\s*=\s*([^;]*).*$)|^.*$/,
      "$1"
    );

    if (!refreshToken) {
      throw new Error("No refresh token available in cookies");
    }
    // Try to refresh the token
    const response = await fetch(`${ROUTING_URL}${getRoute("REFRESH_TOKEN")}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!response.ok) {
      throw new Error("Failed to refresh token");
    }
    const data = await response.json();
    if (data?.access_token) {
      Storage.setItem("accessToken", data.access_token);
      return data.access_token;
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    throw new Error("Failed to refresh token");
  } catch (error) {
    console.error("Token refresh error:", error);
    sessionStorage.removeItem("accessToken");
    document.cookie =
      "refreshToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    // Only throw, don't redirect here. Let fetchData handle logout.
    throw error;
  }
};

// Modify fetchData to handle token refresh
export const fetchData = async (
  key: string,
  method: string,
  params: Record<string, string> = {},
  body: unknown = null,
  query: Record<string, string> = {},
  headers: Record<string, string> = {},
  fetchOpts?: FetchOptions
) => {
  const h = new Headers();
  h.append("Content-Type", "application/json");

  // Check if this is a public endpoint first
  const skipPublicEndpoints = ["LOGIN", "ADMIN_LOGIN", "CH_LOGIN", "REGISTER", "ONBOARDING_PREVIEW", "ONBOARDING_CLAIM"].includes(key);

  // Tenant context: required for protected endpoints, optional for public and ControlHub
  const isControlHub = key.startsWith("CH_");
  const tenantId = fetchOpts?.tenantId || useTenantStore.getState().currentTenantId;
  if (!skipPublicEndpoints && !isControlHub && !tenantId) {
    // Tenant context is missing for protected endpoint
    throw new Error("No tenant context. Please log in again.");
  }

  // fetchOpts.token wins; otherwise read from storage (skip for public endpoints)
  const accessToken = fetchOpts?.token ?? (skipPublicEndpoints ? null : getTokenForEndpoint(key));
  if (accessToken) {
    h.append("Authorization", `Bearer ${accessToken}`);
  }

  Object.entries(headers).forEach(([key, value]) => {
    h.append(key, String(value));
  });

  const q = new URLSearchParams(query).toString();
  const url = `${ROUTING_URL}${pipe(getRoute(key), params)}${q ? `?${q}` : ""}`;

  const options: RequestInit = {
    method,
    headers: h,
    credentials: "include",
  };

  if (body) {
    if (body instanceof FormData) {
      // For FormData, we don't set Content-Type header to let browser set boundary
      h.delete("Content-Type");
      options.body = body;
    } else {
      options.body = JSON.stringify(body);
    }
  }

  let res = await fetch(url, options);

  if (res.ok) {
    if (res.status === 204) {
      return;
    }
    const result = await res.json();
    let payload: unknown;
    if (result.status === 0) {
      payload = result.data;
    } else if (result.success !== undefined) {
      if (result.success) {
        payload = result.data || result;
      } else {
        throw new Error(result.message || "Operation failed");
      }
    } else if (result.status !== undefined && result.status !== 0) {
      throw new Error(result.message || "Operation failed");
    } else {
      payload = result.data || result;
    }
    // Validate tenant ownership of returned data (security check)
    if (!fetchOpts?.skipValidation && !isControlHub) {
      validateResponseTenant(payload);
    }
    return payload;
  }

  // ControlHub sessions have no refresh token — a 401 means the session is dead.
  // Clear it and send the user to the ControlHub login instead of surfacing
  // "failed to load" errors on a page that can no longer fetch anything.
  if (res.status === 401 && key.startsWith("CH_") && key !== "CH_LOGIN") {
    localStorage.removeItem("ch_tokens");
    localStorage.removeItem("ch_user");
    if (!window.location.pathname.startsWith("/controlhub/login")) {
      window.location.href = "/controlhub/login";
    }
    throw new Error("SESSION_EXPIRED");
  }

  // If the response is 401, try to refresh the token and retry the request once
  // Skip token refresh for login endpoints - let them fail naturally
  if (res.status === 401 && !["LOGIN", "ADMIN_LOGIN", "REGISTER"].includes(key)) {
    try {
      const newAccessToken = await refreshAccessToken();
      Storage.setItem("accessToken", newAccessToken);
      h.set("Authorization", `Bearer ${newAccessToken}`);
      res = await fetch(url, options);
      if (res.ok) {
        if (res.status === 204) {
          return;
        }
        const retryResult = await res.json();
        if (retryResult.status !== 0) {
          throw new Error(retryResult.message);
        }
        return retryResult.data;
      }
    } catch (refreshError) {
      console.error('Token refresh failed:', refreshError);
      sessionStorage.removeItem("accessToken");
      document.cookie =
        "refreshToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      // Session is unrecoverable — clear it and return to login rather than
      // leaving the user on a page whose every request fails.
      localStorage.removeItem("auth_tokens");
      localStorage.removeItem("auth_user");
      if (!window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
      throw new Error("SESSION_EXPIRED");
    }
  }

    if (res.status === 429) {
      throw new Error("Too many requests. Try again later")
    }

  // Extract error message from API response
  try {
    const errorData = await res.json();
    // Support multiple error response formats
    const errorMessage = errorData?.message || errorData?.error || `Error: ${res.status} ${res.statusText}`;
    // keep the HTTP status and any structured data (for example duplicate matches) for callers that need them
    throw Object.assign(new Error(errorMessage), { status: res.status, data: errorData?.data });
  } catch (err) {
    // If JSON parsing fails or it's already an error, handle it
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(`Error: ${res.status} ${res.statusText}`);
  }
};

// Export the refresh token function if needed elsewhere
export const refreshToken = refreshAccessToken;

type Endpoints = keyof typeof API;
export const post = (
  key: Endpoints,
  data: unknown,
  params: Record<string, string> = {}
) => {
  return fetchData(key, "POST", params, data);
};

export const list = (
  key: Endpoints,
  params: Record<string, string> = {},
  query: Record<string, string> = {}
) => fetchData(key, "GET", params, null, query);

export const retrieve = (
  key: Endpoints,
  params: Record<string, string> = {},
  query: Record<string, string> = {}
) => fetchData(key, "GET", params, null, query);

export const update = (
  key: Endpoints,
  data: unknown,
  params: Record<string, string> = {}
) => fetchData(key, "PUT", params, data);

export const remove = (key: Endpoints, params: Record<string, string> = {}) =>
  fetchData(key, "DELETE", params);

export const toggleProductAvailability = (
  productId: string,
  isAvailable: boolean,
  deactivatedByAuthority: boolean
) => {
  return update(
    "TOGGLE_PRODUCT_AVAILABILITY",
    { isAvailable, deactivatedByAuthority },
    { id: productId }
  );
};

export const file = async (
  key: Endpoints,
  params: Record<string, string> = {},
  query: Record<string, string> = {},
  headers: Record<string, string> | null = null
) => {
  const h = new Headers();
  h.append("Content-Type", "application/json");

  if (typeof window != "undefined" && !["LOGIN", "ADMIN_LOGIN"].includes(key)) {
    const accessToken = getAccessTokenFromStorage();
    if (accessToken) {
      h.append("Authorization", `Bearer ${accessToken}`);
    }
  }

  if (headers) {
    Object.entries(headers).forEach(([key, value]) => {
      h.append(key, String(value));
    });
  }

  // h.append("X-From-Admin", location.host);
  const q = new URLSearchParams(query).toString();
  const url = `${ROUTING_URL}${pipe(getRoute(key), params)}${q ? `?${q}` : ""}`;

  const options: RequestInit = {
    method: "GET",
    headers: h,
    credentials: "include",
  };

  const res = await fetch(url, options);

  if (res.ok) {
    const disposition = res.headers.get("Content-Disposition");
    const filenameMatch = disposition?.match(
      /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/
    );
    const filename = filenameMatch
      ? filenameMatch[1].replace(/['"]/g, "")
      : "file";

    const blob = await res.blob();
    const urlBlob = window.URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = urlBlob;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(urlBlob);

    return; // No need to return anything else
  }
  const errorMessage = await res.json().then((res) => res.message);
  throw new Error(errorMessage);
};

/**
 * Fetches a file from the backend and returns it as an ArrayBuffer.
 * Useful when the caller needs raw bytes (e.g. for PDF manipulation before re-upload).
 */
export const fetchFileBuffer = async (
  key: Endpoints,
  params: Record<string, string> = {},
  fetchOpts?: FetchOptions,
  query?: Record<string, string>
): Promise<{ buffer: ArrayBuffer; contentType: string }> => {
  const h = new Headers();

  // Check if this is a public endpoint first
  const skipPublicEndpoints = ["LOGIN", "ADMIN_LOGIN", "CH_LOGIN", "REGISTER", "ONBOARDING_PREVIEW", "ONBOARDING_CLAIM"].includes(key);

  const isControlHub = key.startsWith("CH_");
  const tenantId = fetchOpts?.tenantId || useTenantStore.getState().currentTenantId;
  if (!skipPublicEndpoints && !isControlHub && !tenantId) {
    // Tenant context is missing for protected endpoint
    throw new Error("No tenant context. Please log in again.");
  }

  if (typeof window !== "undefined") {
    const accessToken = getTokenForEndpoint(key);
    if (accessToken) {
      h.append("Authorization", `Bearer ${accessToken}`);
    }
  }

  const qs = query && Object.keys(query).length ? `?${new URLSearchParams(query).toString()}` : "";
  const url = `${ROUTING_URL}${pipe(getRoute(key), params)}${qs}`;
  const res = await fetch(url, { method: "GET", headers: h, credentials: "include" });

  if (!res.ok) {
    const errorMessage = await res.json().then((r) => r.message).catch(() => `Error ${res.status}`);
    throw new Error(errorMessage);
  }

  const contentType = res.headers.get('content-type') || '';
  const buffer = await res.arrayBuffer();
  return { buffer, contentType };
};

export const get = async (path: string) => {
  const h = new Headers();
  h.append("Content-Type", "application/json");

  if (typeof window !== "undefined") {
    const accessToken = getAccessTokenFromStorage();
    if (accessToken) {
      h.append("Authorization", `Bearer ${accessToken}`);
    }
  }

  const url = `${ROUTING_URL}${path}`;

  const res = await fetch(url, {
    method: "GET",
    headers: h,
    credentials: "include",
  });

  if (res.ok) {
    const result = await res.json();
    if (result.status === 0) {
      return result.data;
    } else if (result.success !== undefined) {
      if (result.success) {
        return result.data || result;
      } else {
        throw new Error(result.message || "Operation failed");
      }
    } else if (result.status !== undefined && result.status !== 0) {
      throw new Error(result.message || "Operation failed");
    } else {
      return result.data || result;
    }
  }

  // Handle 401 like fetchData
  if (res.status === 401) {
    try {
      const newAccessToken = await refreshAccessToken();
      Storage.setItem("accessToken", newAccessToken);
      h.set("Authorization", `Bearer ${newAccessToken}`);
      const retryRes = await fetch(url, {
        method: "GET",
        headers: h,
        credentials: "include",
      });
      if (retryRes.ok) {
        const retryResult = await retryRes.json();
        if (retryResult.status !== 0) {
          throw new Error(retryResult.message);
        }
        return retryResult.data;
      }
    } catch (refreshError) {
      console.error('Token refresh failed:', refreshError);
      sessionStorage.removeItem("accessToken");
      document.cookie = "refreshToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      throw new Error("SESSION_EXPIRED");
    }
  }

  if (res.status === 429) {
    throw new Error("Too many requests. Try again later");
  }

  try {
    const errorData = await res.json();
    const errorMessage = errorData?.message || errorData?.error || `Error: ${res.status} ${res.statusText}`;
    // keep the HTTP status and any structured data (for example duplicate matches) for callers that need them
    throw Object.assign(new Error(errorMessage), { status: res.status, data: errorData?.data });
  } catch (err) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(`Error: ${res.status} ${res.statusText}`);
  }
};
