export const apiBase =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export type AuthResult = {
  token: string;
  expiresAt: string;
  tenant: {
    id: string;
    slug: string;
  };
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
  };
};

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {})
    }
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(body.message ?? "Request failed.");
  }

  return body as T;
}

export async function authorizedRequest<T>(
  path: string,
  token: string,
  options: RequestInit = {}
) {
  return apiRequest<T>(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {})
    }
  });
}
