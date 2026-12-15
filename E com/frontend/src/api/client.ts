const API_BASE = import.meta.env.VITE_API_URL || '';

export async function apiRequest<T = unknown>(
  path: string,
  token: string | null,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function getDownloadUrl(pathWithQuery: string, token: string): string {
  const sep = pathWithQuery.includes('?') ? '&' : '?';
  return `${API_BASE}${pathWithQuery}${sep}token=${encodeURIComponent(token)}`;
}
