export async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(url, { ...init, headers, credentials: 'same-origin' });
  if (response.status === 401 && !url.startsWith('/api/auth')) {
    window.location.replace('/login');
    throw new Error('Please sign in again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.error ?? 'Could not complete this request. Please retry.');
  return data as T;
}
