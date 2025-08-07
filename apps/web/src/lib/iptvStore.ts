import { useEffect, useReducer } from 'react';

type Listener = () => void;

const STORAGE_KEY = 'iptv.selectedAccountId';

class IptvStore {
  private selectedAccountId: string | null = null;
  private bootstrapped = false;
  private listeners: Set<Listener> = new Set();

  constructor() {
    this.bootstrap();
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  bootstrap() {
    if (this.bootstrapped) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this.selectedAccountId = raw ? String(raw) : null;
    } catch {
      this.selectedAccountId = null;
    }
    this.bootstrapped = true;
  }

  isBootstrapped() {
    return this.bootstrapped;
  }

  getSelectedAccountId() {
    return this.selectedAccountId;
  }

  setSelectedAccountId(id: string | null) {
    this.selectedAccountId = id;
    try {
      if (id) {
        localStorage.setItem(STORAGE_KEY, id);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
    this.notify();
  }
}

export const iptvStore = new IptvStore();

export function useSelectedAccount() {
  const [, force] = useReducer((x: number) => x + 1, 0);

  useEffect(() => {
    iptvStore.bootstrap();
    const unsub = iptvStore.subscribe(force);
    return () => {
      unsub();
    };
  }, []);

  return {
    selectedAccountId: iptvStore.getSelectedAccountId(),
    setSelectedAccountId: (id: string | null) => iptvStore.setSelectedAccountId(id),
    isBootstrapped: iptvStore.isBootstrapped()
  };
}