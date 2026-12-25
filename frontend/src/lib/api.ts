export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

export interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  status: number;
}

export async function apiFetch<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
  onStage?: (name: string) => void,
): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("jurisnova_token") : null;

  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };

  if (onStage) headers.Accept = "application/x-ndjson";
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !["/auth/login", "/auth/register"].includes(endpoint)
    ) {
      // Ignore stale responses that arrived after the user signed in again.
      if (localStorage.getItem("jurisnova_token") === token && window.location.pathname !== "/login") {
        localStorage.removeItem("jurisnova_user");
        localStorage.removeItem("jurisnova_token");
        window.location.replace("/login");
      }
    }
    if (!res.ok) {
      let errDetail = `HTTP ${res.status}: ${res.statusText}`;
      try {
        const errJson = await res.json();
        errDetail = Array.isArray(errJson.detail)
          ? errJson.detail.map((d: { msg: string }) => d.msg).join(", ")
          : errJson.detail || errJson.message || errDetail;
      } catch {
        // ignore parse error
      }
      throw new Error(errDetail);
    }

    // If PDF or blob
    const contentType = res.headers.get("content-type");
    if (contentType && contentType.includes("application/pdf")) {
      return (await res.blob()) as unknown as T;
    }

    if (contentType?.includes("application/x-ndjson") && res.body) {
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        buffer += value ?? "";
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.error) throw new Error(event.error);
          if (event.stage) onStage?.(event.stage);
          if (event.result) return event.result;
        }
        if (done) throw new Error("Investigation stream ended without a result.");
      }
    }
    return await res.json();
  } catch (error) {
    if (typeof window !== "undefined") {
      const message = error instanceof Error ? error.message : "Request failed";
      window.dispatchEvent(
        new CustomEvent("jurisnova:error", {
          detail: {
            message,
            read: !options.method || options.method === "GET",
          },
        }),
      );
    }
    throw error;
  }
}
