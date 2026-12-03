export const TOKEN_STORAGE_KEY = 'ghp_access_token';

const RAW_API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface ApiFetchOptions extends RequestInit {
  token?: string | null;
}

export async function apiFetch<T = unknown>(
  path: string,
  init: ApiFetchOptions = {},
): Promise<T> {
  const { token: explicitToken, headers: initHeaders, ...rest } = init;
  const token = explicitToken !== undefined ? explicitToken : getStoredToken();

  const headers = new Headers(initHeaders || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof rest.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...rest,
    headers,
  });

  let payload: {
    success?: boolean;
    data?: T;
    error?: { code?: string; message?: string; details?: unknown };
  } | null = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    const code = payload?.error?.code || (response.status === 401 ? 'UNAUTHORIZED' : 'API_ERROR');
    const message = payload?.error?.message || response.statusText || 'Request failed';
    throw new ApiClientError(code, message, response.status, payload?.error?.details);
  }

  return payload.data as T;
}

export interface GenerationSseEvent {
  event: 'step' | 'complete' | 'error' | string;
  data: Record<string, unknown>;
}

// Browser EventSource cannot send Authorization headers, so we stream via fetch + ReadableStream
export async function streamGeneration(
  jobId: string,
  onEvent: (evt: GenerationSseEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    Accept: 'text/event-stream',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `${API_BASE_URL}/generations/${encodeURIComponent(jobId)}/stream`,
    {
      method: 'GET',
      headers,
      signal,
    },
  );

  if (!response.ok) {
    let code = 'STREAM_ERROR';
    let message = response.statusText || 'Failed to connect to generation stream';
    try {
      const errJson = await response.json();
      code = errJson?.error?.code || code;
      message = errJson?.error?.message || message;
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiClientError(code, message, response.status);
  }

  if (!response.body) {
    throw new ApiClientError('STREAM_UNSUPPORTED', 'ReadableStream is not available', 500);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchFrame = (frame: string) => {
    const lines = frame.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    try {
      const parsed = JSON.parse(rawData) as Record<string, unknown>;
      onEvent({ event: eventName, data: parsed });
    } catch {
      onEvent({ event: eventName, data: { raw: rawData } });
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
    let separatorIndex = buffer.indexOf('\n\n');
    while (separatorIndex !== -1) {
      const frame = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);
      dispatchFrame(frame);
      separatorIndex = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    dispatchFrame(buffer);
  }
}
