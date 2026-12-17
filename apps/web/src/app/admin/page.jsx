'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import {
  Shield, ArrowLeft, Square, Plus, AlertTriangle, RefreshCw, LogOut,
  Users, Package, Bot, Building2, Receipt, Server, LayoutDashboard, Activity
} from 'lucide-react';
import { BrutalButton, TerminalWindow, LoadingSkeleton } from '../../components/ui';
import styles from './admin.module.css';
import ScrollProgress from '../../components/motion/ScrollProgress';

const NAV = [
  { id: 'ringkasan', label: 'RINGKASAN', icon: LayoutDashboard },
  { id: 'user', label: 'USER', icon: Users },
  { id: 'paket', label: 'PAKET', icon: Package },
  { id: 'worker', label: 'WORKER', icon: Bot },
  { id: 'sewa', label: 'SEWA BOT', icon: Building2 },
  { id: 'transaksi', label: 'TRANSAKSI', icon: Receipt },
  { id: 'sistem', label: 'SISTEM', icon: Server }
];

const rupiah = (value) => `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
const tanggal = (value) => {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeZone: 'Asia/Jakarta'
  }).format(date);
};

export default function AdminPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [extending, setExtending] = useState(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('JADIBOT');
  const [durationDays, setDurationDays] = useState(30);
  const [priceIdr, setPriceIdr] = useState(25000);
  const [dailyAiLimit, setDailyAiLimit] = useState(30);
  const [dailyDlLimit, setDailyDlLimit] = useState(50);
  const [actionBusy, setActionBusy] = useState('');
  const requestIdRef = useRef(0);
  const abortRef = useRef(null);
  const mountedRef = useRef(false);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setError(null);

    try {
      const res = await fetch('/api/admin/overview', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal
      });

      if (requestId !== requestIdRef.current) {
        return false;
      }

      if (res.status === 401 || res.status === 403) {
        router.replace('/dashboard');
        return false;
      }

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          json?.error || `Gagal memuat data admin (HTTP ${res.status}).`
        );
      }

      if (!json || typeof json !== 'object' || Array.isArray(json)) {
        throw new Error('Respons admin tidak valid.');
      }

      const requiredArrays = [
        'instances',
        'transactions',
        'users',
        'plans',
        'rentals'
      ];

      const invalidArray = requiredArrays.find(
        (key) => !Array.isArray(json[key])
      );

      if (invalidArray) {
        throw new Error(`Data admin tidak valid: ${invalidArray}.`);
      }

      if (!json.slots || typeof json.slots !== 'object') {
        throw new Error('Data slot orchestrator tidak valid.');
      }

      if (!json.usageToday || typeof json.usageToday !== 'object') {
        throw new Error('Data penggunaan tidak valid.');
      }

      const numericFields = [
        'usersCount',
        'activeSubs',
        'subsSewaBot',
        'subsJadibot',
        'revenuePaid',
        'revenueToday'
      ];

      for (const field of numericFields) {
        const value = Number(json[field]);

        if (!Number.isFinite(value) || value < 0) {
          throw new Error(`Nilai statistik ${field} tidak valid.`);
        }
      }

      if (requestId !== requestIdRef.current) {
        return false;
      }

      setData(json);
      setError(null);

      return true;
    } catch (err) {
      if (err?.name === 'AbortError') {
        return false;
      }

      if (requestId === requestIdRef.current) {
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data admin.'
        );
      }

      return false;
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);

        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    }
  }, [router]);

  useEffect(() => {
    mountedRef.current = true;

    if (status === 'unauthenticated') {
      router.replace('/login');
    } else if (status === 'authenticated') {
      void load();
    }

    return () => {
      mountedRef.current = false;

      requestIdRef.current += 1;

      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [status, router, load]);

  async function runAdminAction(key, callback) {
    if (actionBusy) {
      return false;
    }

    setActionBusy(key);
    setError(null);

    try {
      await callback();

      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Aksi admin gagal.'
      );

      return false;
    } finally {
      setActionBusy('');
    }
  }

  async function confirmForceStop(instanceId) {
    if (!instanceId) return;

    await runAdminAction(`force-stop:${instanceId}`, async () => {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'FORCE_STOP',
          instanceId
        })
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(json.error || 'Force stop gagal.');
      }

      setConfirming(null);

      const refreshed = await load();

      if (!refreshed) {
        setError('Force stop berhasil, tetapi data dashboard gagal diperbarui.');
      }
    });
  }

  async function confirmExtend(subscriptionId, days) {
    if (!subscriptionId || ![7, 30].includes(Number(days))) {
      setError('Parameter perpanjangan subscription tidak valid.');
      return;
    }

    await runAdminAction(`extend:${subscriptionId}`, async () => {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'EXTEND_SUB',
          subscriptionId,
          days: Number(days)
        })
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(json.error || 'Perpanjangan subscription gagal.');
      }

      setExtending(null);

      const refreshed = await load();

      if (!refreshed) {
        setError('Subscription berhasil diperpanjang, tetapi data gagal diperbarui.');
      }
    });
  }

  async function togglePlan(planId) {
    if (!planId) return;

    await runAdminAction(`toggle-plan:${planId}`, async () => {
      const res = await fetch('/api/admin/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'TOGGLE',
          planId
        })
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(json.error || 'Toggle paket gagal.');
      }

      const refreshed = await load();

      if (!refreshed) {
        setError('Status paket berhasil diubah, tetapi data gagal diperbarui.');
      }
    });
  }

  async function createPlan(e) {
    e.preventDefault();

    const normalizedName = String(name).trim();
    const normalizedDuration = Number(durationDays);
    const normalizedPrice = Number(priceIdr);
    const normalizedAiLimit = Number(dailyAiLimit);
    const normalizedDlLimit = Number(dailyDlLimit);

    if (!normalizedName) {
      setError('Nama paket wajib diisi.');
      return;
    }

    if (
      !Number.isInteger(normalizedDuration) ||
      normalizedDuration < 1 ||
      normalizedDuration > 180
    ) {
      setError('Durasi paket harus antara 1 sampai 180 hari.');
      return;
    }

    if (!Number.isFinite(normalizedPrice) || normalizedPrice < 0) {
      setError('Harga paket tidak valid.');
      return;
    }

    if (
      !Number.isInteger(normalizedAiLimit) ||
      normalizedAiLimit < 0
    ) {
      setError('Kuota AI tidak valid.');
      return;
    }

    if (
      !Number.isInteger(normalizedDlLimit) ||
      normalizedDlLimit < 0
    ) {
      setError('Kuota download tidak valid.');
      return;
    }

    await runAdminAction('create-plan', async () => {
      const res = await fetch('/api/admin/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: normalizedName,
          type,
          durationDays: normalizedDuration,
          priceIdr: normalizedPrice,
          dailyAiLimit: normalizedAiLimit,
          dailyDlLimit: normalizedDlLimit
        })
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(json.error || 'Gagal membuat paket.');
      }

      setName('');
      setDailyAiLimit(30);
      setDailyDlLimit(50);

      const refreshed = await load();

      if (!refreshed) {
        setError('Paket berhasil dibuat, tetapi data gagal diperbarui.');
      }
    });
  }

  if (loading) {
    return (
      <div data-console="admin" className="p-10">
        <ScrollProgress />
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          <div role="status" className="font-mono text-xs font-black uppercase tracking-widest text-neon">
            Memuat konsol operator...
          </div>
          <LoadingSkeleton count={8} height={14} aria-label="Memuat data konsol operator" />
        </div>
      </div>
    );
  }

  const instances = data?.instances ?? [];
  const plans = data?.plans ?? [];
  const users = data?.users ?? [];
  const rentals = data?.rentals ?? [];
  const transactions = data?.transactions ?? [];
  const slots = data?.slots ?? { active: 0, max: 20, available: 20, offline: false };
  const kpis = [
    { label: 'TOTAL USER', value: data?.usersCount ?? 0, sub: 'terdaftar' },
    { label: 'SUBS AKTIF', value: data?.activeSubs ?? 0, sub: 'berlaku' },
    { label: 'SUBS SEWA BOT', value: data?.subsSewaBot ?? 0, sub: 'grup aktif' },
    { label: 'SUBS JADIBOT', value: data?.subsJadibot ?? 0, sub: 'nomor sendiri' },
    { label: 'PENDAPATAN', value: rupiah(data?.revenuePaid), sub: 'transaksi PAID' },
    { label: 'PENDAPATAN HARI INI', value: rupiah(data?.revenueToday), sub: 'transaksi PAID hari ini' },
    { label: 'PENGGUNAAN HARI INI', value: data?.usageToday?.cmdTotal ?? 0, sub: 'perintah harian' },
    { label: 'SLOT VPS', value: `${slots.active}/${slots.max ?? 20}`, sub: slots.offline ? 'OFFLINE' : `${slots.available ?? 0} tersedia` },
    { label: 'WORKER DB', value: instances.length, sub: 'tercatat' },
    { label: 'GRUP SEWA', value: rentals.length, sub: 'nomor owner' }
  ];

  return (
    <main data-console="admin" className={styles.shell}>
      <header className={styles.topbar}>
        <div className="flex flex-wrap items-center gap-3">
          <span className={styles.brandMark}><Shield className="h-5 w-5" /></span>
          <div>
            <div className={styles.brand}>ARABSBOT <span className={styles.brandDim}>// OPS</span></div>
            <div className={styles.topMeta}>SUPERADMIN CONSOLE</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={styles.topMeta}>{session?.user?.email}</span>
          <Link href="/dashboard" className={`${styles.btn} ${styles.secondary} text-xs px-3`}>
            <ArrowLeft className="mr-1 inline h-3.5 w-3.5" /> Ruang User
          </Link>
          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className={`${styles.btn} ${styles.secondary} text-xs px-3`}
          >
            <LogOut className="mr-1 inline h-3.5 w-3.5" /> Keluar
          </button>
        </div>
      </header>

      <div className={styles.layout}>
        <nav className={styles.nav} aria-label="Navigasi konsol operator">
          {NAV.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`} className={styles.navLink}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </a>
          ))}
        </nav>

        <div className={styles.content}>
          {error && (
            <div className={`${styles.error} mb-6`} role="alert">
              <AlertTriangle className="mr-2 inline h-4 w-4 text-hot" aria-hidden="true" />
              {error}
              <BrutalButton onClick={load} variant="ghost" className={`${styles.btn} ${styles.secondary} ml-3`}>
                <RefreshCw className="mr-1 inline h-3.5 w-3.5" /> Coba lagi
              </BrutalButton>
            </div>
                    )}

          {loading && data && (
            <p className="mb-4 text-xs text-zinc-400" role="status">
              Memperbarui data konsol operator...
            </p>
          )}

          {data && (
            <>
          {/* 1 — RINGKASAN */}
          <section id="ringkasan" className={`${styles.section} ${styles.anchor} mb-8 p-5`}>
            <h2 className={styles.panelTitle}><Activity className="h-4 w-4" /> 01 / RINGKASAN</h2>
            <div className={styles.kpiGrid}>
              {kpis.map((kpi) => (
                <div key={kpi.label} className={styles.stat}>
                  <div className={styles.statLabel}>{kpi.label}</div>
                  <div className={styles.statValue}>{kpi.value}</div>
                  <div className={styles.statSub}>{kpi.sub}</div>
                </div>
              ))}
            </div>
          </section>

          {/* 2 — USER */}
          <section id="user" className={`${styles.section} ${styles.anchor} mb-8 p-5`}>
            <h2 className={styles.panelTitle}><Users className="h-4 w-4" /> 02 / USER</h2>
            {users.length ? (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>EMAIL</th><th>NAMA</th><th>ROLE</th><th>SUBS</th><th>BERGABUNG</th></tr></thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className={styles.mono}>{u.email}</td>
                        <td>{u.name}</td>
                        <td><span className={u.role === 'SUPERADMIN' ? styles.badgeHot : styles.badgeOk}>{u.role}</span></td>
                        <td>{u._count?.subscriptions ?? 0}</td>
                        <td className={styles.muted}>{tanggal(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className={styles.empty}>Belum ada user.</div>}
          </section>

          {/* 3 — PAKET */}
          <section id="paket" className={`${styles.section} ${styles.anchor} mb-8 p-5`}>
            <h2 className={styles.panelTitle}><Package className="h-4 w-4" /> 03 / PAKET</h2>
            <form onSubmit={createPlan} className={`${styles.form} mb-5`}>
              <div>
                <label htmlFor="admin-nama">Nama Paket</label>
                <input id="admin-nama" type="text" required value={name} onChange={(e) => setName(e.target.value)} className={styles.input} />
              </div>
              <div>
                <label htmlFor="admin-type">Tipe</label>
                <select id="admin-type" value={type} onChange={(e) => setType(e.target.value)} className={styles.select}>
                  <option value="JADIBOT">JADIBOT</option>
                  <option value="SEWA_BOT">SEWA_BOT</option>
                </select>
              </div>
              <div>
                <label htmlFor="admin-durasi">Durasi (hari)</label>
                <input id="admin-durasi" type="number" min={1} max={180} value={durationDays} onChange={(e) => setDurationDays(e.target.value)} className={styles.input} />
              </div>
              <div>
                <label htmlFor="admin-harga">Harga (Rp)</label>
                <input id="admin-harga" type="number" min={0} value={priceIdr} onChange={(e) => setPriceIdr(e.target.value)} className={styles.input} />
              </div>
              <div>
                <label htmlFor="admin-ai-limit">Kuota AI/hari</label>
                <input id="admin-ai-limit" type="number" min={0} value={dailyAiLimit} onChange={(e) => setDailyAiLimit(Number(e.target.value))} className={styles.input} />
              </div>
              <div>
                <label htmlFor="admin-dl-limit">Kuota DL/hari</label>
                <input id="admin-dl-limit" type="number" min={0} value={dailyDlLimit} onChange={(e) => setDailyDlLimit(Number(e.target.value))} className={styles.input} />
              </div>
              <div className="lg:col-span-1">
                <BrutalButton
                  type="submit"
                  disabled={Boolean(actionBusy)}
                >
                  <Plus className="mr-1 inline h-3.5 w-3.5" />
                  {actionBusy === 'create-plan' ? 'Menyimpan...' : 'Tambah Paket'}
                </BrutalButton>
              </div>
            </form>
            {plans.length ? (
              <div className="space-y-2">
                {plans.map((p) => (
                  <div key={p.id} className={styles.row}>
                    <div>
                      <span className="font-bold text-white">{p.name}</span>{' '}
                      <span className={styles.muted}>
                        ({p.type} • {p.durationDays}h • {rupiah(p.priceIdr)})
                      </span>
                    </div>
                    <button
                      onClick={() => togglePlan(p.id)}
                      disabled={Boolean(actionBusy)}
                      className={`${styles.toggle} ${p.isActive ? styles.active : styles.inactive}`}
                      aria-pressed={p.isActive}
                    >
                      {actionBusy === `toggle-plan:${p.id}` ? 'Memproses...' : p.isActive ? 'AKTIF' : 'NONAKTIF'}
                    </button>
                  </div>
                ))}
              </div>
            ) : <div className={styles.empty}>Belum ada paket.</div>}
          </section>

          {/* 4 — WORKER */}
          <section id="worker" className={`${styles.section} ${styles.anchor} mb-8 p-5`}>
            <h2 className={styles.panelTitle}><Bot className="h-4 w-4" /> 04 / WORKER</h2>
            {instances.length ? (
              <div className="space-y-2">
                {instances.map((inst) => (
                  <div key={inst.id} className={styles.row}>
                    <div>
                      <span className="font-bold text-white">{inst.subscription?.plan?.name || 'Bot Instance'}</span>{' '}
                      <span className={styles.muted}>({inst.phoneNumber}) — {inst.subscription?.user?.email}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={styles.mono}>{inst.status}</span>
                      {confirming === inst.id ? (
                        <>
                          <BrutalButton
                            onClick={() => confirmForceStop(inst.id)}
                            disabled={Boolean(actionBusy)}
                            variant="danger"
                            className="text-xs px-3"
                          >
                            Ya, Force Stop
                          </BrutalButton>
                          <BrutalButton onClick={() => setConfirming(null)} variant="ghost" className="text-xs px-3">Batal</BrutalButton>
                        </>
                      ) : (
                        <>
                          <BrutalButton
                            onClick={() => setConfirming(inst.id)}
                            disabled={Boolean(actionBusy)}
                            variant="hot"
                            className="text-xs px-3"
                          >
                            <Square className="mr-1 inline h-3.5 w-3.5" /> Force Stop
                          </BrutalButton>
                          {inst.subscription?.id && (
                            <>
                              <BrutalButton
                                onClick={() => confirmExtend(inst.subscription.id, 7)}
                                disabled={Boolean(actionBusy)}
                                variant="ghost"
                                className="text-xs px-3"
                                title="Perpanjang 7 hari"
                              >+7h</BrutalButton>
                              <BrutalButton
                                onClick={() => confirmExtend(inst.subscription.id, 30)}
                                disabled={Boolean(actionBusy)}
                                variant="ghost"
                                className="text-xs px-3"
                                title="Perpanjang 30 hari"
                              >+30h</BrutalButton>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : <div className={styles.empty}>Belum ada worker terdaftar.</div>}
          </section>

          {/* 5 — SEWA BOT */}
          <section id="sewa" className={`${styles.section} ${styles.anchor} mb-8 p-5`}>
            <h2 className={styles.panelTitle}><Building2 className="h-4 w-4" /> 05 / SEWA BOT (NOMOR OWNER)</h2>
            {rentals.length ? (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>GROUP JID</th><th>PELANGGAN</th><th>PAKET</th><th>WORKER</th><th>AKTIF S/D</th><th>AKSI</th></tr></thead>
                  <tbody>
                    {rentals.map((r) => (
                      <tr key={r.id}>
                        <td className={styles.mono}>{r.groupJid}</td>
                        <td>{r.subscription?.user?.email || '—'}</td>
                        <td>{r.subscription?.plan?.name || '—'}</td>
                        <td className={styles.mono}>{r.workerId}</td>
                        <td className={styles.muted}>{tanggal(r.expiredAt)}</td>
                        <td>
                          {r.subscription?.id && (
                            <>
                            <BrutalButton
                                onClick={() => confirmExtend(r.subscription.id, 7)}
                                disabled={Boolean(actionBusy)}
                                variant="ghost"
                                className="text-xs px-2"
                                title="Perpanjang 7 hari"
                              >+7h</BrutalButton>
                              <BrutalButton
                                onClick={() => confirmExtend(r.subscription.id, 30)}
                                disabled={Boolean(actionBusy)}
                                variant="ghost"
                                className="text-xs px-2"
                                title="Perpanjang 30 hari"
                              >+30h</BrutalButton>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className={styles.empty}>Belum ada grup tersewa.</div>}
          </section>

          {/* 6 — TRANSAKSI */}
          <section id="transaksi" className={`${styles.section} ${styles.anchor} mb-8 p-5`}>
            <h2 className={styles.panelTitle}><Receipt className="h-4 w-4" /> 06 / TRANSAKSI</h2>
            {transactions.length ? (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>ORDER</th><th>USER</th><th>PAKET</th><th>NOMINAL</th><th>STATUS</th></tr></thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className={styles.mono}>{tx.orderId}</td>
                        <td>{tx.user?.email || '—'}</td>
                        <td>{tx.plan?.name || '—'}</td>
                        <td className={styles.mono}>{rupiah(tx.amountIdr)}</td>
                        <td><span className={tx.status === 'PAID' ? styles.badgeOk : styles.badgeWarn}>{tx.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className={styles.empty}>Belum ada transaksi.</div>}
          </section>

          {/* 7 — SISTEM */}
          <section id="sistem" className={`${styles.section} ${styles.anchor} p-5`}>
            <h2 className={styles.panelTitle}><Server className="h-4 w-4" /> 07 / SISTEM &amp; KESEHATAN</h2>
            <div className={styles.healthGrid}>
              <div className={styles.stat}><div className={styles.statLabel}>SLOT AKTIF</div><div className={styles.statValue}>{slots.active ?? 0}</div></div>
              <div className={styles.stat}><div className={styles.statLabel}>SLOT MAKS</div><div className={styles.statValue}>{slots.max ?? 20}</div></div>
              <div className={styles.stat}><div className={styles.statLabel}>TERSEDIA</div><div className={styles.statValue}>{slots.available ?? 0}</div></div>
              <div className={styles.stat}><div className={styles.statLabel}>ORCHESTRATOR</div><div className={styles.statValue}>{slots.offline ? 'DOWN' : 'UP'}</div></div>
            </div>
            <TerminalWindow label="ORCHESTRATOR / SLOTS" status={slots.offline ? 'OFFLINE' : 'ONLINE'} className="mt-4">
              <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-zinc-300">
                {JSON.stringify(slots, null, 2)}
              </pre>
            </TerminalWindow>
          </section>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
