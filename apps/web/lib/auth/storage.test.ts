import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { saveAuthToken, getAuthToken, clearAuthToken } from './storage';

describe('auth storage', () => {
  let store: Record<string, string> = {};

  beforeEach(() => {
    store = {};
    const mockLocalStorage = {
      getItem: vi.fn((key: string) => store[key] ?? null),
      setItem: vi.fn((key: string, value: string) => {
        store[key] = value;
      }),
      removeItem: vi.fn((key: string) => {
        delete store[key];
      }),
      clear: vi.fn(() => {
        store = {};
      }),
    };
    vi.stubGlobal('localStorage', mockLocalStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves auth token', () => {
    saveAuthToken('test-token');
    expect(localStorage.setItem).toHaveBeenCalledWith('stepup.auth.token', 'test-token');
    expect(store['stepup.auth.token']).toBe('test-token');
  });

  it('gets auth token when it exists', () => {
    store['stepup.auth.token'] = 'existing-token';
    const token = getAuthToken();
    expect(localStorage.getItem).toHaveBeenCalledWith('stepup.auth.token');
    expect(token).toBe('existing-token');
  });

  it('returns null when auth token does not exist', () => {
    const token = getAuthToken();
    expect(localStorage.getItem).toHaveBeenCalledWith('stepup.auth.token');
    expect(token).toBeNull();
  });

  it('clears auth token', () => {
    store['stepup.auth.token'] = 'token-to-delete';
    clearAuthToken();
    expect(localStorage.removeItem).toHaveBeenCalledWith('stepup.auth.token');
    expect(store['stepup.auth.token']).toBeUndefined();
  });
});
