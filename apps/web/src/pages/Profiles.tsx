import { useEffect, useReducer, useState } from 'react';
import { authStore } from '../lib/authStore';
import { api, type Profile } from '../lib/apiClient';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';

function useSelectedProfile() {
  const [id, setId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('viewit_selected_profile');
    } catch {
      return null;
    }
  });
  const update = (next: string | null) => {
    setId(next);
    try {
      if (next) localStorage.setItem('viewit_selected_profile', next);
      else localStorage.removeItem('viewit_selected_profile');
    } catch {}
  };
  return { selectedProfileId: id, setSelectedProfileId: update };
}

export function Profiles() {
  const [, force] = useReducer((x: number) => x + 1, 0);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState<{ name: string; avatar?: string }>({ name: '' });
  const { selectedProfileId, setSelectedProfileId } = useSelectedProfile();

  useEffect(() => {
    const unsub = authStore.subscribe(force);
    return unsub;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!authStore.isAuthenticated()) return;
      setLoading(true);
      setErr(null);
      const res = await api.profiles.list();
      if (!cancelled) {
        if (res.ok && res.data) setProfiles(res.data);
        else setErr(res.error || 'Failed to load profiles');
        setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [authStore.getToken()]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const res = await api.profiles.create({ name: form.name.trim(), avatar: form.avatar });
    if (!res.ok) {
      setErr(res.error || 'Failed to create profile');
      return;
    }
    const next = res.data!;
    const list = [...profiles, next];
    setProfiles(list);
    setForm({ name: '' });
    // After first profile is created, navigate to home by changing location
    if (list.length === 1) {
      setSelectedProfileId(next.id);
      window.location.href = '/';
    }
  }

  async function onUpdate(p: Profile, patch: Partial<Pick<Profile, 'name' | 'avatar'>>) {
    const res = await api.profiles.update(p.id, patch);
    if (!res.ok) {
      setErr(res.error || 'Failed to update profile');
      return;
    }
    const upd = res.data!;
    setProfiles((arr) => arr.map((x) => (x.id === p.id ? upd : x)));
  }

  async function onDelete(p: Profile) {
    const res = await api.profiles.remove(p.id);
    if (!res.ok) {
      setErr(res.error || 'Failed to delete profile');
      return;
    }
    setProfiles((arr) => arr.filter((x) => x.id !== p.id));
    if (selectedProfileId === p.id) setSelectedProfileId(null);
  }

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Profiles</h1>
        {authStore.isAuthenticated() ? (
          <Button variant="secondary" onClick={() => authStore.logout()}>
            Sign out
          </Button>
        ) : null}
      </header>

      <form onSubmit={onCreate} className="card p-4 space-y-3 max-w-md">
        <Input
          label="Create new profile"
          placeholder="Profile name"
          value={form.name}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setForm((f) => ({ ...f, name: e.target.value }))
          }
          required
        />
        <div className="flex gap-2">
          <Button type="submit" disabled={loading}>
            Add
          </Button>
        </div>
        {err ? <div className="text-sm text-red-400">{err}</div> : null}
      </form>

      {loading ? (
        <div className="text-muted">Loading...</div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
          {profiles.map((p) => (
            <div key={p.id} className="card p-3 flex flex-col gap-3">
              <div className="aspect-square w-full rounded-md bg-gray-700/60" />
              <input
                className="input"
                defaultValue={p.name}
                onBlur={(e) => {
                  const v = (e.target as HTMLInputElement).value.trim();
                  if (v && v !== p.name) onUpdate(p, { name: v });
                }}
              />
              <div className="flex gap-2">
                <Button
                  variant={selectedProfileId === p.id ? 'primary' : 'secondary'}
                  onClick={() => {
                    setSelectedProfileId(p.id);
                    window.location.href = '/';
                  }}
                >
                  {selectedProfileId === p.id ? 'Using' : 'Use'}
                </Button>
                <Button variant="ghost" onClick={() => onDelete(p)}>
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}