'use client';

import { useState, useEffect, useCallback, createContext, useContext } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export interface AdminAuthState {
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    loginError: string | null;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
}

const AdminAuthContext = createContext<AdminAuthState | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
    const [token, setToken] = useState<string | null>(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [loginError, setLoginError] = useState<string | null>(null);

    useEffect(() => {
        const stored = localStorage.getItem('adminSessionToken');
        if (!stored) {
            setIsLoading(false);
            return;
        }

        // Validate the stored token against an always-on admin route (no feature flag
        // gates /admin/shadow/stats). Before this, an expired token was trusted, so every
        // page rendered "Failed to load" with no hint that the session was the problem.
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch(`${API_BASE}/admin/shadow/stats`, {
                    headers: { Authorization: `Bearer ${stored}` },
                });
                if (cancelled) return;
                if (res.ok) {
                    setToken(stored);
                    setIsAuthenticated(true);
                } else if (res.status === 404 || res.status === 401) {
                    localStorage.removeItem('adminSessionToken');
                    setLoginError('Your admin session expired. Log in again.');
                } else {
                    // API up but unhappy for another reason: keep the session and let the
                    // pages report their own errors.
                    setToken(stored);
                    setIsAuthenticated(true);
                }
            } catch {
                if (cancelled) return;
                setToken(stored);
                setIsAuthenticated(true);
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();

        return () => { cancelled = true; };
    }, []);

    const login = useCallback(async (email: string, password: string) => {
        setLoginError(null);
        try {
            const response = await fetch(`${API_BASE}/admin/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || 'Login failed');
            }
            const data = await response.json();
            setToken(data.sessionToken);
            setIsAuthenticated(true);
            localStorage.setItem('adminSessionToken', data.sessionToken);
        } catch (err) {
            setLoginError(err instanceof Error ? err.message : 'Login failed');
            throw err;
        }
    }, []);

    const logout = useCallback(async () => {
        try {
            if (token) {
                await fetch(`${API_BASE}/admin/logout`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                });
            }
        } catch {
            // ignore
        }
        setToken(null);
        setIsAuthenticated(false);
        localStorage.removeItem('adminSessionToken');
    }, [token]);

    const fetchWithAuth = useCallback(async (url: string, options: RequestInit = {}) => {
        const headers: Record<string, string> = {
            ...(options.headers as Record<string, string>),
        };
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        const response = await fetch(`${API_BASE}${url}`, { ...options, headers });

        if (response.status === 401) {
            setIsAuthenticated(false);
            setToken(null);
            localStorage.removeItem('adminSessionToken');
            setLoginError('Your admin session expired. Log in again.');
            throw new Error('Your admin session expired. Log in again.');
        }

        if (response.status === 404) {
            // Admin routes answer 404 for an expired session and for a tab whose flag is
            // off, so the two cannot be told apart by status. This used to sign the admin
            // out on the first request of a switched-off tab; now it says what happened.
            throw new Error(
                'The API answered 404 for this tab. Either the tab is switched off on the server '
                + '(set ADMIN_COMMAND_CENTER_ENABLED plus the flag this tab needs, see backend/.env.example) '
                + 'or your admin session expired: reload and log in again.'
            );
        }

        return response;
    }, [token]);

    return (
        <AdminAuthContext.Provider value={{ token, isAuthenticated, isLoading, loginError, login, logout, fetchWithAuth }}>
            {children}
        </AdminAuthContext.Provider>
    );
}

export function useAdminAuth(): AdminAuthState {
    const ctx = useContext(AdminAuthContext);
    if (!ctx) {
        throw new Error('useAdminAuth must be used within AdminAuthProvider');
    }
    return ctx;
}
