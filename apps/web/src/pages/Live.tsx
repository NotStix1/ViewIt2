import * as React from 'react';
import { api, type Category, type NormalizedItem } from '../lib/apiClient';
import { useSelectedAccount } from '../lib/iptvStore';
import AccountSelect from '../components/iptv/AccountSelect';
import CategoryList from '../components/iptv/CategoryList';
import ContentGrid from '../components/iptv/ContentGrid';
import { SectionHeader } from '../components/iptv/_shared';

export function Live() {
  const { selectedAccountId } = useSelectedAccount();

  const [summaryLoading, setSummaryLoading] = React.useState(false);
  const [categories, setCategories] = React.useState<Category[] | undefined>(undefined);
  const [listLoading, setListLoading] = React.useState(false);
  const [items, setItems] = React.useState<NormalizedItem[] | undefined>(undefined);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string | number | null>(null);
  const [page, setPage] = React.useState(1);
  const limit = 40;

  // Load summary (categories) when account changes
  React.useEffect(() => {
    async function loadSummary() {
      if (!selectedAccountId) {
        setCategories(undefined);
        return;
      }
      setSummaryLoading(true);
      const res = await api.iptv.content.summary(selectedAccountId);
      if (res.ok && res.data) {
        setCategories(res.data.liveCategories || []);
      } else {
        setCategories([]);
      }
      setSummaryLoading(false);
    }
    setSelectedCategoryId(null);
    setPage(1);
    loadSummary();
  }, [selectedAccountId]);

  // Load items whenever account/category/page changes
  React.useEffect(() => {
    async function loadItems() {
      if (!selectedAccountId) {
        setItems(undefined);
        return;
      }
      setListLoading(true);
      setError(null);
      const res = await api.iptv.content.live(selectedAccountId, {
        categoryId: selectedCategoryId ?? undefined,
        page,
        limit
      });
      if (res.ok && res.data) {
        setItems(res.data);
      } else {
        setError(res.error || 'Failed to load channels');
        setItems([]);
      }
      setListLoading(false);
    }
    loadItems();
  }, [selectedAccountId, selectedCategoryId, page]);

  return (
    <section className="space-y-4">
      <SectionHeader
        title="Live"
        right={<AccountSelect onChange={() => {
          // handled via store effect above
        }} />}
      />

      <div className="card p-3">
        <CategoryList
          categories={categories}
          loading={summaryLoading}
          selectedCategoryId={selectedCategoryId}
          onSelect={(id) => {
            setSelectedCategoryId(id);
            setPage(1);
          }}
        />
      </div>

      {error ? <div className="text-sm text-red-400">{error}</div> : null}

      <ContentGrid
        items={items}
        loading={listLoading}
        emptyMessage={selectedAccountId ? 'No channels found' : 'Select an account to load channels'}
        page={page}
        limit={limit}
        onPageChange={setPage}
        buildHref={(it) => `/live/${encodeURIComponent(it.id)}`}
      />
    </section>
  );
}

export default Live;