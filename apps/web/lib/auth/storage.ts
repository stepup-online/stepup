"use client";

const TOKEN_KEY = "stepup.auth.token";

export function saveAuthToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getAuthToken() {
  const current = localStorage.getItem(TOKEN_KEY);

  if (current) {
    return current;
  }

  return null;
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
}
