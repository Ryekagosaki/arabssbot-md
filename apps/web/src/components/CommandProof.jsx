'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

const fallback = {
  total: 499,
  categories: [
    { category: 'AI', commands: ['ai', 'gpt', 'gemini', 'ringkas', 'parafrase', 'debugai'] },
    { category: 'DEV', commands: ['repo', 'commit', 'deploy', 'json', 'regex', 'sql'] },
    { category: 'DOWNLOADER', commands: ['ytmp3', 'ytmp4', 'tiktok', 'ig', 'twitter', 'spotify'] },
    { category: 'GAMES', commands: ['tebak', 'suit', 'rpg', 'quiz', 'slot', 'leaderboard'] },
    { category: 'GROUP', commands: ['sticker', 'welcome', 'kick', 'mute', 'poll', 'tagall'] },
    { category: 'MEDIA', commands: ['image', 'crop', 'compress', 'audio', 'video', 'thumbnail'] },
    { category: 'MUSIC', commands: ['play', 'pause', 'next', 'queue', 'lyric', 'shuffle'] },
    { category: 'OWNER', commands: ['ban', 'unban', 'broadcast', 'config', 'restart', 'eval'] },
    { category: 'SEARCH', commands: ['google', 'wiki', 'news', 'weather', 'translate', 'search'] },
    { category: 'TOOLS', commands: ['shortlink', 'qr', 'clipboard', 'timer', 'note', 'calc'] }
  ]
};

const normalize = (item) => {
  if (typeof item === 'string') return { category: item, commands: [] };
  if (!item || typeof item.category !== 'string') return null;
  return {
    category: item.category.toUpperCase(),
    commands: Array.isArray(item.commands) ? item.commands.filter((command) => typeof command === 'string') : []
  };
};

export default function CommandProof() {
  const [data, setData] = useState(fallback);
  const [active, setActive] = useState('AI');
  const [apiError, setApiError] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/commands')
      .then((response) => {
        if (!response.ok) throw new Error('Command API unavailable');
        return response.json();
      })
      .then((result) => {
        const valid = Number.isFinite(result.total) && result.total > 0 && Array.isArray(result.categories);
        if (alive && valid) {
          setData(result);
          setActive(String(result.categories[0]?.category || 'AI').toUpperCase());
          setApiError(false);
        } else if (alive) {
          setApiError(true);
        }
      })
      .catch((error) => {
        if (alive) {
          console.error('Command API unavailable:', error);
          setApiError(true);
        }
      });
    return () => { alive = false; };
  }, []);

  const categories = useMemo(
    () => data.categories.map(normalize).filter(Boolean),
    [data]
  );
  const selected = categories.find((item) => item.category === active) || categories[0];
  const commands = selected?.commands || [];

  return (
    <div className="command-ui">
      <div className="command-ui-top">
        <p className="command-count">
          <strong>{data.total}</strong>
          <span>command terpasang</span>
        </p>
        <Link href="/commands" className="command-source text-electric hover:underline">Lihat semua {data.total} command →</Link>
        {apiError && (
          <span className="command-source-error">Data command tidak dapat dimuat — tampilan fallback.</span>
        )}
      </div>

      <div className="command-ui-body">
        <div className="command-cats" role="group" aria-label="Kategori command">
          {categories.map((item) => (
            <button
              key={item.category}
              type="button"
              className="command-cat"
              aria-pressed={item.category === selected?.category}
              onClick={() => setActive(item.category)}
            >
              {item.category}
            </button>
          ))}
        </div>
        <div className="command-list" aria-live="polite">
          <span className="command-list-label">{selected?.category} / {commands.length} ditampilkan</span>
          <div className="command-chips">
            {commands.slice(0, 12).map((command) => (
              <span key={command} className="command-chip inline-flex min-h-[44px] items-center justify-center px-3 py-2 font-mono-brutal text-sm font-bold">
                .{command}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}