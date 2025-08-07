import { api, type User } from './apiClient';

type Listener = () => void;

class AuthStore {
  private tokenMemory: string | null = null;
  private userMemory: User | null = null;
  private bootstrapped = false;
  private loadingUser = false;
  private listeners: Set<Listener> = new Set();

  constructor() {
    // hydrate token from localStorage on first load (fallback only)
    try {
      const t = localStorage.getItem('viewit_auth_token');
      if (t) this.tokenMemory = t;
    } catch {
      // ignore storage errors (SSR or privacy mode)
    }
  }

  getToken(): string | null {
    return this.tokenMemory;
  }

  getUser(): User | null {
    return this.userMemory;
  }

  isAuthenticated(): boolean {
    return !!this.tokenMemory;
  }

  isLoadingUser(): boolean {
    return this.loadingUser;
  }

  isBootstrapped(): boolean {
    return this.bootstrapped;
  }

  setToken(token: string | null) {
    this.tokenMemory = token;
    try {
      if (token) {
        localStorage.setItem('viewit_auth_token', token);
      } else {
        localStorage.removeItem('viewit_auth_token');
      }
    } catch {
      // ignore storage errors
    }
    this.emit();
  }

  setUser(user: User | null) {
    this.userMemory = user;
    this.emit();
  }

  async bootstrap(): Promise<void> {
    if (this.bootstrapped) return;
    if (!this.tokenMemory) {
      this.bootstrapped = true;
      this.emit();
      return;
    }
    this.loadingUser = true;
    this.emit();
    const res = await api.auth.me();
    if (res.ok && res.data) {
      this.userMemory = res.data.user;
    } else {
      // invalid token; clear
      this.userMemory = null;
      this.setToken(null);
    }
    this.loadingUser = false;
    this.bootstrapped = true;
    this.emit();
  }

  async login(email: string, password: string) {
    const res = await api.auth.login(email, password);
    if (!res.ok) return res;
    this.setToken(res.data!.token);
    // preload me
    const me = await api.auth.me();
    if (me.ok) this.setUser(me.data!.user);
    return res;
  }

  async register(email: string, password: string) {
    const res = await api.auth.register(email, password);
    if (!res.ok) return res;
    this.setToken(res.data!.token);
    const me = await api.auth.me();
    if (me.ok) this.setUser(me.data!.user);
    return res;
  }

  async logout() {
    try {
      await api.auth.logout();
    } finally {
      this.setUser(null);
      this.setToken(null);
      try {
        localStorage.removeItem('viewit_selected_profile');
      } catch {}
    }
    return { ok: true as const };
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }
}

export const authStore = new AuthStore();