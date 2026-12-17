'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Bot, Search, ArrowLeft, Terminal, X, Loader2 } from 'lucide-react';
import {
  BrutalButton
} from '../../components/ui';
import styles from './commands.module.css';
import ScrollProgress from '../../components/motion/ScrollProgress';

function ErrorState({ error, onRetry }) {
  return (
    <div className={styles.errorBanner} role="alert">
      <Terminal className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      <span>{error}</span>
      <BrutalButton
        onClick={onRetry}
        variant="ghost"
        className="ml-auto px-2 py-1 text-xs font-black border-2 border-hot text-hot hover:bg-hot hover:text-void"
        aria-label="Coba lagi"
      >
        Coba Lagi
      </BrutalButton>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className={styles.loadingState} role="status" aria-live="polite" aria-label="Memuat daftar command">
      <Loader2 className="h-8 w-8 animate-spin mb-3 text-neon" aria-hidden="true" />
      <p>Memuat command...</p>
      <div className="mt-4 flex w-full max-w-xs flex-col gap-2">
        <div className="h-3 w-full rounded-brutal bg-zinc-800/50 animate-pulse" />
        <div className="h-3 w-3/4 rounded-brutal bg-zinc-800/50 animate-pulse" />
        <div className="h-3 w-1/2 rounded-brutal bg-zinc-800/50 animate-pulse" />
      </div>
    </div>
  );
}

function EmptyState({ isSearching, query, selectedCat, categories }) {
  return (
    <div className={styles.emptyState} role="status" aria-label="Tidak ada command tersedia">
      <Search className={styles.emptyStateIcon} aria-hidden="true" />
      {isSearching ? (
        <>
          <h3>Tidak ada hasil</h3>
          <p>
            Tidak ditemukan command untuk &quot;{query}&quot;
            {selectedCat !== 'ALL' && ` di kategori ${selectedCat}`}
          </p>
        </>
      ) : categories.length === 0 ? (
        <>
          <h3>Belum ada command</h3>
          <p>Data command kosong dari server</p>
        </>
      ) : (
        <>
          <h3>Kategori kosong</h3>
          <p>Kategori &quot;{selectedCat}&quot; tidak memiliki command</p>
        </>
      )}
    </div>
  );
}

export default function CommandsPage() {
  const [data, setData] = useState({ total: 0, categories: [] });
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const catButtonsRef = useRef([]);
  const searchInputRef = useRef(null);
  const [copiedCmd, setCopiedCmd] = useState('');
  const copiedTimerRef = useRef(null);

  const clearCopyFeedback = () => {
    clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = null;
    setCopiedCmd('');
  };

  const handleCopyCommand = async (cmd) => {
    clearCopyFeedback();
    setCopiedCmd(cmd);
    copiedTimerRef.current = setTimeout(clearCopyFeedback, 1800);
    try {
      await navigator.clipboard?.writeText(`.${cmd}`);
    } catch (_err) {
      // Clipboard not available or denied — visual feedback still shown.
    }
  };

  const fetchCommands = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/commands');
      if (!res.ok) {
        throw new Error('Gagal memuat daftar command');
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
      setData({ total: 0, categories: [] });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCommands();
  }, [fetchCommands]);

  const handleSearchChange = (e) => {
    setQuery(e.target.value);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Escape') {
      setQuery('');
      e.currentTarget.blur();
    }
  };

  const handleCategoryKeyDown = (e, index, cats) => {
    const catKeys = ['ALL', ...cats.map(c => c.category)];
    let newIndex = index;
    if (e.key === 'ArrowRight' && index < catKeys.length - 1) newIndex = index + 1;
    if (e.key === 'ArrowLeft' && index > 0) newIndex = index - 1;
    if (e.key === 'Home') newIndex = 0;
    if (e.key === 'End') newIndex = catKeys.length - 1;
    if (newIndex !== index) {
      e.preventDefault();
      setSelectedCat(catKeys[newIndex]);
      catButtonsRef.current[newIndex]?.focus();
    }
  };

  const clearSearch = () => {
    setQuery('');
    searchInputRef.current?.focus();
  };

  const categories = data.categories ?? [];
  const totalCommands = data.total ?? 0;

  const filtered = categories
    .filter((c) => selectedCat === 'ALL' || c.category === selectedCat)
    .map((c) => ({
      ...c,
      commands: c.commands.filter((cmd) =>
        cmd.toLowerCase().includes(query.toLowerCase())
      ),
    }))
    .filter((c) => c.commands.length > 0);

  const hasResults = filtered.length > 0;
  const isSearching = query.length > 0;
  const catKeys = ['ALL', ...categories.map(c => c.category)];
  return (
    <main className={styles.page}>
      <ScrollProgress />
      <header className={styles.header}>
        <div className={styles.headerTitle}>
          <Bot className="h-6 w-6 text-neon" aria-hidden="true" />
          <div>
            <h1 className="text-xl font-black text-white">Command Explorer</h1>
            <p className="text-xs text-zinc-400">
              {totalCommands} command aktif siap pakai di ArabsBot MD
            </p>
          </div>
        </div>
        <Link
          href="/"
          className={styles.backLink}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Beranda
        </Link>
      </header>

      {error ? (
        <ErrorState error={error} onRetry={fetchCommands} />
      ) : isLoading ? (
        <LoadingSkeleton />
      ) : totalCommands === 0 ? (
        <EmptyState
          isSearching={isSearching}
          query={query}
          selectedCat={selectedCat}
          categories={categories}
        />
      ) : (
        <>
          <div className={styles.toolbar}>
            <div className={styles.searchWrapper}>
              <label htmlFor="command-search" className={styles.searchLabel}>
                Cari command
              </label>
              <Search
                className={styles.searchIcon}
                aria-hidden="true"
              />
              <input
                id="command-search"
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={handleSearchChange}
                onKeyDown={handleSearchKeyDown}
                placeholder="Cari command... (contoh: sticker, ytmp3, gemini, antilink)"
                className={styles.searchInput}
                aria-describedby="search-hint"
              />
              {query && (
                <BrutalButton
                  onClick={clearSearch}
                  variant="ghost"
                  className={styles.clearButton}
                  aria-label="Hapus pencarian"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </BrutalButton>
              )}
              <span id="search-hint" className="sr-only">
                Ketik untuk memfilter, tekan Escape untuk menghapus
              </span>
            </div>

            <div className={styles.categoryList} role="group" aria-label="Filter kategori">
              {catKeys.map((catKey, idx) => (
                <button
                  ref={(el) => { catButtonsRef.current[idx] = el; }}
                  key={catKey}
                  onClick={() => setSelectedCat(catKey)}
                  onKeyDown={(e) => handleCategoryKeyDown(e, idx, categories)}
                  className={styles.categoryButton}
                  aria-pressed={selectedCat === catKey}
                >
                  {catKey === 'ALL' ? 'SEMUA' : `${catKey} (${categories.find(c => c.category === catKey)?.commands.length ?? 0})`}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.resultsGrid} role="list" aria-label="Daftar command per kategori">
            {hasResults ? (
              filtered.map((cat) => (
                <section key={cat.category} className={styles.categorySection} role="listitem">
                  <div className={styles.categoryHeader}>
                    <h2 className="flex items-center gap-2 text-base font-black text-white">
                      <Terminal className={styles.categoryIcon} aria-hidden="true" />
                      {cat.category}
                    </h2>
                    <span className={styles.commandCount}>
                      {cat.commands.length} CMD
                    </span>
                  </div>
                  <div className={styles.commandChips} role="group" aria-label={`Command ${cat.category}`}>
                    {cat.commands.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => handleCopyCommand(cmd)}
                        aria-label={`Salin command .${cmd}`}
                        className={`${styles.commandChip} ${copiedCmd === cmd ? styles.commandChipCopied : ''}`}
                      >
                        {copiedCmd === cmd ? 'Disalin!' : `.${cmd}`}
                      </button>
                    ))}
                  </div>
                </section>
              ))
            ) : (
              <EmptyState
                isSearching={true}
                query={query}
                selectedCat={selectedCat}
                categories={categories}
              />
            )}
          </div>
        </>
      )}
    </main>
  );
}
