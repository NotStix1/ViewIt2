type Listener = () => void;

class ProfileStore {
  private selectedId: string | null = null;
  private listeners: Set<Listener> = new Set();

  constructor() {
    try {
      this.selectedId = localStorage.getItem('viewit_selected_profile');
    } catch {
      this.selectedId = null;
    }
  }

  getSelectedId() {
    return this.selectedId;
  }

  setSelectedId(id: string | null) {
    this.selectedId = id;
    try {
      if (id) localStorage.setItem('viewit_selected_profile', id);
      else localStorage.removeItem('viewit_selected_profile');
    } catch {}
    this.emit();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }
}

export const profileStore = new ProfileStore();