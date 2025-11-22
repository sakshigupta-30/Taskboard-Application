export async function fetchJson(input: RequestInfo, init?: RequestInit) {
  const res = await fetch(input, init);
  const text = await res.text();

  if (!res.ok) {
    let message = "Request failed";
    try {
      const data = text ? JSON.parse(text) : null;
      if (data && typeof data.message === "string") {
        message = data.message;
      }
    } catch {}

    const error = new Error(message) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return text ? JSON.parse(text) : null;
}
