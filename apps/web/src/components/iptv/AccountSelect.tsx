import * as React from 'react';
import { api, type IptvAccount } from '../../lib/apiClient';
import { iptvStore, useSelectedAccount } from '../../lib/iptvStore';
import { Link } from 'react-router-dom';

interface AccountSelectProps {
  className?: string;
  onChange?: (id: string | null) => void;
}

export function AccountSelect({ className = '', onChange }: AccountSelectProps) {
  const { selectedAccountId, setSelectedAccountId } = useSelectedAccount();
  const [loading, setLoading] = React.useState(false);
  const [accounts, setAccounts] = React.useState<IptvAccount[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      const res = await api.iptv.accounts.list();
      if (!mounted) return;
      if (res.ok && res.data) {
        setAccounts(res.data);
      } else {
        setError(res.error || 'Failed to load accounts');
      }
      setLoading(false);
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value || null;
    iptvStore.setSelectedAccountId(id);
    setSelectedAccountId(id);
    onChange?.(id);
  }

  if (loading) {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <div className="h-9 w-40 animate-pulse rounded-md bg-gray-800/80" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`text-sm text-red-400 ${className}`} aria-live="polite">
        {error}
      </div>
    );
  }

  if (!accounts.length) {
    return (
      <div className={`text-sm text-muted ${className}`}>
        No IPTV accounts. <Link className="text-emerald-400 underline" to="/iptv/accounts">Add account</Link>.
      </div>
    );
  }

  return (
    <label className={`flex items-center gap-2 ${className}`}>
      <span className="text-sm text-muted">Account</span>
      <select
        aria-label="Select IPTV account"
        className="input h-9 w-56 bg-gray-900"
        value={selectedAccountId ?? ''}
        onChange={handleChange}
      >
        <option value="">Select account…</option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.username}@{new URL(a.serverUrl).host}
          </option>
        ))}
      </select>
    </label>
  );
}

export default AccountSelect;