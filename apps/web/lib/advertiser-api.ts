"use client";

import { apiBase } from "./auth/api";

const ADVERTISER_TOKEN_KEY = "stepup.advertiser.token";

export function saveAdvertiserToken(token: string) {
  localStorage.setItem(ADVERTISER_TOKEN_KEY, token);
}

export function getAdvertiserToken() {
  return localStorage.getItem(ADVERTISER_TOKEN_KEY);
}

export function clearAdvertiserToken() {
  localStorage.removeItem(ADVERTISER_TOKEN_KEY);
}

export async function advertiserApiRequest<T>(path: string, options: RequestInit = {}) {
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

export async function authorizedAdvertiserRequest<T>(
  path: string,
  token: string,
  options: RequestInit = {}
) {
  return advertiserApiRequest<T>(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {})
    }
  });
}

export async function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;

      if (typeof result !== "string") {
        reject(new Error("Unable to read file."));
        return;
      }

      const [, base64 = ""] = result.split(",");
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });
}
