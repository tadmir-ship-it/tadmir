// API requests use the backend error format { code, message, fields }.
// VALIDATION_ERROR includes per-field details: [{ field, type, message }].
// Only undefined omits the request body. Send false, 0, an empty string and null as JSON.
export async function request(path, { method = 'GET', body, token, signal } = {}) {
  const hasBody = body !== undefined;
  const response = await fetch(`/api${path}`, {
    method, signal,
    headers: { ...(hasBody ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: hasBody ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = data?.error;
    throw Object.assign(new Error(error?.message || 'ERROR'), {
      code: error?.code,
      fields: error?.fields || [],
      status: response.status,
    });
  }
  return data;
}
