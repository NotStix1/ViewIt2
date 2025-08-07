import * as React from 'react';
import { api, type IptvAccount } from '../lib/apiClient';
import { iptvStore } from '../lib/iptvStore';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { LoadingInline, SkeletonRow, SectionHeader } from '../components/iptv/_shared';
import { useToast } from '../components/ui/useToast';

type FormState = {
  serverUrl: string;
  username: string;
  password: string;
  test: boolean;
};

type InlineEdit = {
  id: string;
  serverUrl: string;
  username: string;
  password: string;
};

export function IptvAccounts() {
  const { success: toastSuccess, error: toastError, info: toastInfo } = useToast();
  const [listLoading, setListLoading] = React.useState(false);
  const [accounts, setAccounts] = React.useState<IptvAccount[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const [form, setForm] = React.useState<FormState>({
    serverUrl: '',
    username: '',
    password: '',
    test: true
  });
  const [submitLoading, setSubmitLoading] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const [editing, setEditing] = React.useState<InlineEdit | null>(null);
  const [rowBusy, setRowBusy] = React.useState<string | null>(null);
  const [rowMessage, setRowMessage] = React.useState<Record<string, string | null>>({});

  React.useEffect(() => {
    let mounted = true;
    async function load() {
      setListLoading(true);
      setError(null);
      const res = await api.iptv.accounts.list();
      if (!mounted) return;
      if (res.ok && res.data) {
        setAccounts(res.data);
      } else {
        setError(res.error || 'Failed to load accounts');
        toastError(res.error || 'Failed to load accounts. Please retry.');
      }
      setListLoading(false);
    }
    load();
    return () => {
      mounted = false;
    };
  }, [toastError]);

  function validateForm(f: FormState) {
    const issues: Record<string, string> = {};
    try {
      // simple URL check
      const u = new URL(f.serverUrl);
      if (!u.protocol.startsWith('http')) issues.serverUrl = 'Must be http(s) URL';
    } catch {
      issues.serverUrl = 'Invalid URL';
    }
    if (!f.username.trim()) issues.username = 'Username required';
    if (!f.password.trim()) issues.password = 'Password required';
    return issues;
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    const issues = validateForm(form);
    if (Object.keys(issues).length) {
      const msg = Object.values(issues)[0];
      setSubmitError(msg);
      toastError(msg);
      return;
    }
    setSubmitLoading(true);
    const res = await api.iptv.accounts.create({
      serverUrl: form.serverUrl.trim(),
      username: form.username.trim(),
      password: form.password,
      test: form.test
    });
    setSubmitLoading(false);
    if (!res.ok || !res.data) {
      const msg = res.error || 'Failed to create account';
      setSubmitError(msg);
      toastError(msg);
      return;
    }
    setAccounts((prev) => [res.data!, ...prev]);
    setForm({ serverUrl: '', username: '', password: '', test: form.test });
    toastSuccess('Account added');
    // After first successful create, set as selected if none selected yet
    if (!iptvStore.getSelectedAccountId()) {
      iptvStore.setSelectedAccountId(res.data.id);
      toastInfo('Selected the new account by default');
    }
  }

  function startEdit(a: IptvAccount) {
    setEditing({ id: a.id, serverUrl: a.serverUrl, username: a.username, password: '' });
  }

  function cancelEdit() {
    setEditing(null);
  }

  async function saveEdit() {
    if (!editing) return;
    setRowBusy(editing.id);
    setRowMessage((m) => ({ ...m, [editing.id]: null }));
    const payload: Partial<{ serverUrl: string; username: string; password: string; test?: boolean }> = {
      serverUrl: editing.serverUrl,
      username: editing.username
    };
    if (editing.password) payload.password = editing.password;
    const res = await api.iptv.accounts.update(editing.id, payload);
    setRowBusy(null);
    if (!res.ok || !res.data) {
      const msg = res.error || 'Update failed';
      setRowMessage((m) => ({ ...m, [editing.id]: msg }));
      toastError(msg);
      return;
    }
    setAccounts((prev) => prev.map((x) => (x.id === editing.id ? res.data! : x)));
    setEditing(null);
    toastSuccess('Account updated');
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this IPTV account?')) return;
    setRowBusy(id);
    const res = await api.iptv.accounts.remove(id);
    setRowBusy(null);
    if (!res.ok) {
      const msg = res.error || 'Delete failed';
      setRowMessage((m) => ({ ...m, [id]: msg }));
      toastError(msg);
      return;
    }
    setAccounts((prev) => prev.filter((x) => x.id !== id));
    if (iptvStore.getSelectedAccountId() === id) {
      iptvStore.setSelectedAccountId(null);
      toastInfo('Selected account removed');
    }
    toastSuccess('Account deleted');
  }

  async function handleTest(id: string) {
    setRowBusy(id);
    setRowMessage((m) => ({ ...m, [id]: null }));
    const res = await api.iptv.accounts.test(id);
    setRowBusy(null);
    const ok = !!res.ok;
    const msg = ok ? 'Connection OK' : res.error || 'Connection failed';
    setRowMessage((m) => ({ ...m, [id]: msg }));
    ok ? toastSuccess('Connection OK') : toastError(msg);
  }

  return (
    <section className="space-y-6">
      <SectionHeader title="IPTV Accounts" />

      <div className="card p-4">
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <Input
            label="Server URL"
            placeholder="http://host:port"
            value={form.serverUrl}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, serverUrl: e.target.value }))}
            required
          />
          <Input
            label="Username"
            placeholder="user"
            value={form.username}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, username: e.target.value }))}
            required
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={form.password}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, password: e.target.value }))}
            required
          />
          <label className="mt-6 inline-flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              className="h-4 w-4 accent-emerald-600"
              checked={form.test}
              onChange={(e) => setForm((f) => ({ ...f, test: e.target.checked }))}
            />
            Test credentials before saving
          </label>
          <div className="md:col-span-4 flex items-center gap-3">
            <Button type="submit" disabled={submitLoading}>
              {submitLoading ? 'Creating…' : 'Add account'}
            </Button>
            {submitError ? <span className="text-sm text-red-400">{submitError}</span> : null}
          </div>
        </form>
      </div>

      <div className="card p-4">
        <div className="mb-3 text-sm text-muted">Existing accounts</div>
        {listLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="text-sm text-red-400">{error}</div>
        ) : accounts.length === 0 ? (
          <div className="text-sm text-muted">No accounts yet. Add one above.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-muted">
                <tr>
                  <th className="px-2 py-2">Server</th>
                  <th className="px-2 py-2">Username</th>
                  <th className="px-2 py-2">Created</th>
                  <th className="px-2 py-2">Updated</th>
                  <th className="px-2 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {accounts.map((a) => {
                  const editingRow = editing && editing.id === a.id;
                  const busy = rowBusy === a.id;
                  const msg = rowMessage[a.id];
                  return (
                    <tr key={a.id}>
                      <td className="px-2 py-2">
                        {editingRow ? (
                          <input
                            className="input h-8 w-64"
                            value={editing!.serverUrl}
                            onChange={(e) => setEditing((ed) => (ed ? { ...ed, serverUrl: e.target.value } : ed))}
                          />
                        ) : (
                          <span className="font-mono text-xs">{a.serverUrl}</span>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        {editingRow ? (
                          <input
                            className="input h-8 w-40"
                            value={editing!.username}
                            onChange={(e) => setEditing((ed) => (ed ? { ...ed, username: e.target.value } : ed))}
                          />
                        ) : (
                          <span>{a.username}</span>
                        )}
                      </td>
                      <td className="px-2 py-2">{new Date(a.createdAt).toLocaleString()}</td>
                      <td className="px-2 py-2">{new Date(a.updatedAt).toLocaleString()}</td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-2">
                          {editingRow ? (
                            <>
                              <Button size="sm" variant="primary" disabled={busy} onClick={saveEdit}>
                                Save
                              </Button>
                              <Button size="sm" variant="ghost" disabled={busy} onClick={cancelEdit}>
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleTest(a.id)}>
                                {busy ? 'Testing…' : 'Test'}
                              </Button>
                              <Button size="sm" variant="ghost" disabled={busy} onClick={() => startEdit(a)}>
                                Edit
                              </Button>
                              <Button size="sm" variant="ghost" disabled={busy} onClick={() => handleDelete(a.id)}>
                                Delete
                              </Button>
                            </>
                          )}
                          {msg ? <span className="text-xs text-muted">{msg}</span> : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default IptvAccounts;