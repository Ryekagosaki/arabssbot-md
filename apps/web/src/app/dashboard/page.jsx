'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bot, Play, Square, LogOut, Cpu, CreditCard, Shield, Terminal,
  Activity, Users, Gauge, Receipt, Rocket, Smartphone
} from 'lucide-react';
import {
  GlassPanel,
  BrutalButton,
  StatusBadge,
  TerminalWindow,
  LoadingSkeleton
} from '../../components/ui';
import styles from './dashboard.module.css';
import { parseInstanceEvent } from '../../lib/instance-sse.js';
import { validateGroupJid } from '../../lib/provisioning.js';
import ScrollProgress from '../../components/motion/ScrollProgress';

const isActive = (sub) => sub?.status === 'ACTIVE' && new Date(sub.expiredAt) > new Date();
const rupiah = (value) => `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
const tanggal = (value) => new Date(value).toLocaleDateString('id-ID');

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');

  const [phone, setPhone] = useState('');
  const [botName, setBotName] = useState('ArabsBot MD');
  const [prefix, setPrefix] = useState('.');
  const [geminiKey, setGeminiKey] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [sewaGroup, setSewaGroup] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [liveLog, setLiveLog] = useState('');
  const [busy, setBusy] = useState(false);
  const [sewaBusy, setSewaBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('info');
  const [restartBusy, setRestartBusy] = useState(null);
  const [groupJids, setGroupJids] = useState({});
  const [checkoutBusy, setCheckoutBusy] = useState(null);
  const [stopBusy, setStopBusy] = useState(null);
  const [trialBusy, setTrialBusy] = useState(null);
  const [editingRentalId, setEditingRentalId] = useState(null);
  const [newGroupJid, setNewGroupJid] = useState('');
  const [editingInstanceId, setEditingInstanceId] = useState(null);
  const [newBotName, setNewBotName] = useState('');
  const [newPrefix, setNewPrefix] = useState('');
  const [configBusy, setConfigBusy] = useState(null);
  const streamRef = useRef(null);
  const dashboardRequestIdRef = useRef(0);
  const dashboardAbortRef = useRef(null);
  const [copiedPairing, setCopiedPairing] = useState('');
  const copiedPairingTimerRef = useRef(null);

  const clearCopyPairing = () => {
    clearTimeout(copiedPairingTimerRef.current);
    copiedPairingTimerRef.current = null;
    setCopiedPairing('');
  };

  const handleCopyPairing = async () => {
    clearCopyPairing();
    setCopiedPairing('KODE');
    copiedPairingTimerRef.current = setTimeout(clearCopyPairing, 1800);
    try {
      await navigator.clipboard?.writeText(pairingCode);
    } catch (_err) {
      // Clipboard not available or denied — feedback still shown.
    }
  };

  const loadDashboard = useCallback(async () => {
    const requestId = ++dashboardRequestIdRef.current;

    // Cancel any previous request so stale responses don't overwrite fresh data.
    dashboardAbortRef.current?.abort();

    const controller = new AbortController();
    dashboardAbortRef.current = controller;

    setDashboardLoading(true);
    setDashboardError('');

    try {
      const res = await fetch('/api/dashboard', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal
      });

      if (requestId !== dashboardRequestIdRef.current) {
        return false;
      }

      if (res.status === 401) {
        router.replace('/login');
        return false;
      }

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          json?.error ||
          `Gagal memuat dashboard (HTTP ${res.status}).`
        );
      }

      if (
        !json ||
        typeof json !== 'object' ||
        Array.isArray(json)
      ) {
        throw new Error('Respons dashboard tidak valid.');
      }

      // Validasi kontrak data dari /api/dashboard.
      const requiredArrays = [
        'subscriptions',
        'instances',
        'rentals',
        'plans',
        'transactions'
      ];

      const invalidArray = requiredArrays.find(
        (key) => !Array.isArray(json[key])
      );

      if (invalidArray) {
        throw new Error(
          `Format respons dashboard tidak valid: ${invalidArray}.`
        );
      }

      if (
        !json.usageToday ||
        typeof json.usageToday !== 'object' ||
        Array.isArray(json.usageToday) ||
        !Array.isArray(json.usageToday.bySubscription)
      ) {
        throw new Error('Format data penggunaan dashboard tidak valid.');
      }

      if (
        !json.slots ||
        typeof json.slots !== 'object' ||
        Array.isArray(json.slots)
      ) {
        throw new Error('Format data slot VPS tidak valid.');
      }

      const usageTotal = Number(json.usageToday.total);

      if (!Number.isFinite(usageTotal) || usageTotal < 0) {
        throw new Error('Total penggunaan dashboard tidak valid.');
      }

      // Pastikan hanya request terbaru yang boleh memperbarui state.
      if (requestId !== dashboardRequestIdRef.current) {
        return false;
      }

      setData({
        ...json,
        usageToday: {
          ...json.usageToday,
          total: usageTotal
        }
      });

      // Tampilkan kode pairing yang sudah tersimpan di DB saat halaman dibuka/refresh.
      // Event live tetap mengambil prioritas saat stream aktif.
      const storedPairing = json.instances.find(
        (inst) => inst.status === 'PAIRING' && inst.pairingCode
      );
      if (storedPairing && !streamRef.current) {
        setPairingCode(storedPairing.pairingCode);
        setLiveLog((prev) => prev || 'Kode pairing tersimpan. Masukkan di WhatsApp.');
      }

      setDashboardError('');

      return true;
    } catch (err) {
      if (err?.name === 'AbortError') {
        return false;
      }

      if (requestId === dashboardRequestIdRef.current) {
        setDashboardError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data dashboard.'
        );
      }

      return false;
    } finally {
      // Request lama tidak boleh mengubah loading state request terbaru.
      if (requestId === dashboardRequestIdRef.current) {
        setDashboardLoading(false);

        if (dashboardAbortRef.current === controller) {
          dashboardAbortRef.current = null;
        }
      }
    }
  }, [router]);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
      return undefined;
    }

    if (status !== 'authenticated') {
      return undefined;
    }

    void loadDashboard();

    return () => {
      dashboardRequestIdRef.current += 1;

      dashboardAbortRef.current?.abort();
      dashboardAbortRef.current = null;
    };
  }, [status, router, loadDashboard]);

  useEffect(() => () => streamRef.current?.close(), []);

  function connectSse(instanceId) {
    streamRef.current?.close();
    setPairingCode('');
    setLiveLog('Menghubungkan ke orchestrator...');
    const es = new EventSource(`/api/instances/${instanceId}/stream`);
    streamRef.current = es;

    const handle = (eventName) => (ev) => {
      for (const action of parseInstanceEvent(eventName, ev.data)) {
        if (action.type === 'pairing') setPairingCode(action.code);
        if (action.type === 'log') setLiveLog(action.line);
        if (action.type === 'terminal') {
          es.close();
          if (streamRef.current === es) streamRef.current = null;
          setLiveLog(action.error
            ? action.error
            : action.status === 'CONNECTED'
              ? 'Bot terhubung. Pairing selesai.'
              : `Worker ${action.status}. Cek status instance di bawah.`);
          loadDashboard();
        }
      }
    };

    for (const name of ['status', 'pairing', 'log']) {
      es.addEventListener(name, handle(name));
    }
    es.onopen = () => {
      setLiveLog((prev) => (prev === 'Menghubungkan ke orchestrator...' ? 'Terhubung ke orchestrator. Menunggu kode pairing...' : prev));
    };
    es.onmessage = handle('message');
    es.onerror = () => {
      es.close();
      if (streamRef.current === es) streamRef.current = null;
      setLiveLog((prev) => (
        prev === 'Menghubungkan ke orchestrator...' || prev === 'Terhubung ke orchestrator. Menunggu kode pairing...'
          ? 'Koneksi stream terputus. Cek status instance di bawah.'
          : prev
      ));
    };
  }

  async function startJadibot(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setMsgType('info');
    try {
      const apiKeys = {};
      if (geminiKey.trim()) apiKeys.GEMINI_API_KEY = geminiKey.trim();
      if (openaiKey.trim()) apiKeys.OPENAI_API_KEY = openaiKey.trim();

      const res = await fetch('/api/instances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'JADIBOT', phone, botName, prefix, apiKeys })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal start Jadibot');
      setMsgType('info');
      setMsg('Worker Jadibot dimulai. Masukkan 8-digit pairing code di WhatsApp kamu.');
      connectSse(json.instance.id);
      await loadDashboard();
    } catch (err) {
      setMsgType('error');
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function startSewa(groupJid) {
    const gid = String(groupJid || sewaGroup).trim().toLowerCase();
    const invalid = validateGroupJid(gid);
    if (invalid) {
      setMsgType('error');
      setMsg(invalid);
      return;
    }
    setSewaBusy(true);
    setMsg('');
    setMsgType('info');
    try {
      const res = await fetch('/api/instances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'SEWA_BOT', groupJid: gid, botName, prefix })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengaktifkan Sewa Bot');
      setSewaGroup('');
      setMsgType('info');
      setMsg('Sewa Bot aktif memakai nomor owner. Tidak perlu pairing code.');
      await loadDashboard();
    } catch (err) {
      setMsgType('error');
      setMsg(err.message);
    } finally {
      setSewaBusy(false);
    }
  }

  async function stopInstance(id) {
    if (stopBusy) return;
    setStopBusy(id);
    setMsg('');
    setMsgType('info');
    try {
      const res = await fetch(`/api/instances/${id}/stop`, { method: 'POST' });
      if (!res.ok) throw new Error('Gagal menghentikan instance');
      await loadDashboard();
    } catch (err) {
      setMsgType('error');
      setMsg(err.message);
    } finally {
      setStopBusy(null);
    }
  }

  async function restartInstance(id) {
    setRestartBusy(id);
    setMsg('');
    setMsgType('info');
    try {
      const res = await fetch(`/api/instances/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restart: true })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Gagal restart instance');
      setMsgType('info');
      setMsg('Instance direstart. Menghubungkan stream...');
      connectSse(id);
      await loadDashboard();
    } catch (err) {
      setMsgType('error');
      setMsg(err?.message || 'Gagal restart instance');
    } finally {
      setRestartBusy(null);
    }
  }

  async function activateTrial(planId, gid) {
    setTrialBusy(planId);
    setMsg('');
    setMsgType('info');
    try {
      const res = await fetch('/api/trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, groupJid: gid }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Aktivasi trial gagal');
      setMsgType('info');
      setMsg(json.mode === 'SEWA_BOT'
        ? `Trial Sewa Bot aktif untuk grup ${json.groupJid}.`
        : 'Trial Jadibot aktif. Mulai pairing untuk nomor Anda.');
      await loadDashboard();
    } catch (err) {
      setMsgType('error');
      setMsg(err.message || 'Aktivasi trial gagal');
    } finally {
      setTrialBusy(null);
    }
  }

  async function updateRental(rentalId) {
    const gid = newGroupJid.trim().toLowerCase();
    const invalid = validateGroupJid(gid);
    if (invalid) {
      setMsgType('error');
      setMsg(invalid);
      return;
    }
    setConfigBusy(rentalId);
    try {
      const res = await fetch(`/api/rentals/${rentalId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupJid: gid }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Gagal mengupdate Group JID');
      }
      setEditingRentalId(null);
      setNewGroupJid('');
      await loadDashboard();
    } catch (err) {
      setMsgType('error');
      setMsg(err.message || 'Gagal mengupdate Group JID');
    } finally {
      setConfigBusy(null);
    }
  }

  async function updateInstanceConfig(instanceId) {
    const botName = newBotName.trim() || undefined;
    const prefix = newPrefix.trim() || undefined;
    setConfigBusy(instanceId);
    try {
      const res = await fetch(`/api/instances/${instanceId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botName, prefix, restart: true }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Gagal mengupdate config bot');
      }
      setEditingInstanceId(null);
      setNewBotName('');
      setNewPrefix('');
      setMsgType('info');
      setMsg('Config bot diperbarui. Worker akan restart dengan konfigurasi baru.');
      await loadDashboard();
    } catch (err) {
      setMsgType('error');
      setMsg(err.message || 'Gagal mengupdate config bot');
    } finally {
      setConfigBusy(null);
    }
  }

  async function checkoutPlan(plan) {
    setMsg('');
    setMsgType('info');
    const gid = (groupJids[plan.id] || '').trim();
    if (plan.type === 'SEWA_BOT' && validateGroupJid(gid)) {
      setMsgType('error');
      setMsg('Group JID wajib diisi dan berakhiran @g.us');
      return;
    }
    setCheckoutBusy(plan.id);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          method: 'QRIS',
          groupJid: plan.type === 'SEWA_BOT' ? gid : undefined
        })
      });
      const json = await res.json();
      if (!res.ok) {
        setMsgType('error');
        setMsg(json.error || 'Checkout gagal');
        return;
      }
      await loadDashboard();
      if (json.tripay?.checkout_url) {
        const win = window.open(json.tripay.checkout_url, '_blank', 'noopener,noreferrer');
        if (!win) {
          setMsgType('info');
          setMsg('Tidak dapat membuka tab pembayaran. Silakan klik tombol Bayar di Riwayat Transaksi.');
        }
      } else {
        setMsgType('info');
        setMsg('Transaksi dibuat! Cek riwayat transaksi di bawah.');
      }
    } catch (err) {
      setMsgType('error');
      setMsg(err.message || 'Checkout gagal');
    } finally {
      setCheckoutBusy(null);
    }
  }

  if (!data) {
    return (
      <div className="flex min-h-[100svh] flex-col items-center justify-center gap-4 px-5 font-mono text-sm text-neon">
        {dashboardError ? (
          <>
            <p
              role="alert"
              className="max-w-xl text-center text-sm text-hot"
            >
              Gagal memuat dashboard: {dashboardError}
            </p>

            <button
              type="button"
              onClick={() => void loadDashboard()}
              disabled={dashboardLoading}
              className="rounded-brutal border-2 border-electric px-4 py-2 font-bold text-electric transition hover:bg-electric hover:text-void disabled:cursor-not-allowed disabled:opacity-50"
            >
              {dashboardLoading ? 'Memuat ulang...' : 'Coba Lagi'}
            </button>
          </>
        ) : (
          <GlassPanel className="flex flex-col items-center gap-4 p-10 text-center">
            <p role="status" className="font-mono text-xs font-black uppercase tracking-widest text-neon">
              Memuat Dashboard ArabsBot...
            </p>
            <LoadingSkeleton count={5} height={14} className="w-72" aria-label="Memuat konten dashboard" />
          </GlassPanel>
        )}
      </div>
    );
  }

  const sewaSub = data.subscriptions?.find(
    (s) => s.plan?.type === 'SEWA_BOT' && isActive(s)
  );
  const jadiSub = data.subscriptions?.find(
    (s) => s.plan?.type === 'JADIBOT' && isActive(s)
  );
  const activeSubForQuota = jadiSub || sewaSub;

  const usageBySubscription = Array.isArray(data.usageToday?.bySubscription)
    ? data.usageToday.bySubscription
    : [];

  const todayBySub =
    usageBySubscription.find(
      (u) => u.subscriptionId === activeSubForQuota?.id
    ) || usageBySubscription[0] || null;

  const toSafeNumber = (value) => {
    const number = Number(value ?? 0);
    return Number.isFinite(number) ? Math.max(0, number) : 0;
  };

  const aiUsed = toSafeNumber(todayBySub?.aiUsed);
  const dlUsed = toSafeNumber(todayBySub?.dlUsed);

  const dailyAiLimit = toSafeNumber(
    todayBySub?.dailyAiLimit ??
    activeSubForQuota?.plan?.dailyAiLimit
  );

  const dailyDlLimit = toSafeNumber(
    todayBySub?.dailyDlLimit ??
    activeSubForQuota?.plan?.dailyDlLimit
  );

  const quotaMax = dailyAiLimit + dailyDlLimit;
  const usage = toSafeNumber(data.usageToday?.total);
  const meteredUsage = aiUsed + dlUsed;

  const aiPct = dailyAiLimit > 0
    ? Math.min(100, Math.round((aiUsed / dailyAiLimit) * 100))
    : 0;

  const dlPct = dailyDlLimit > 0
    ? Math.min(100, Math.round((dlUsed / dailyDlLimit) * 100))
    : 0;

  const quotaPct = quotaMax > 0
    ? Math.min(100, Math.round((meteredUsage / quotaMax) * 100))
    : 0;

  const rentals = Array.isArray(data.rentals) ? data.rentals : [];
  const instances = Array.isArray(data.instances) ? data.instances : [];

  return (
    <main data-console="user" className="mx-auto max-w-6xl px-5 py-8">
      <ScrollProgress />
      {/* AREA 1 — Ringkasan langganan */}
      <header className="mb-8">
        <GlassPanel className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <Bot className="h-7 w-7 text-neon" />
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-electric">Ruang Pelanggan</p>
              <h1 className="text-lg font-black text-white">Halo, {session?.user?.name || 'Pelanggan'}</h1>
              <p className="text-xs text-zinc-400">{session?.user?.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-brutal border-2 border-white/20 bg-void px-3 py-1.5 text-xs font-bold text-zinc-300">
              <Activity className="h-3.5 w-3.5 text-neon" /> Paket aktif:{' '}
              {[sewaSub && 'Sewa Bot', jadiSub && 'Jadibot'].filter(Boolean).join(' + ') || '—'}
            </div>
            <div className="rounded-brutal border-2 border-electric/50 bg-electric/10 px-3 py-1.5 text-xs font-black text-electric">
              <Cpu className="mr-1 inline h-3.5 w-3.5" />
              Slot VPS: {data.slots?.active ?? 0} / {data.slots?.max ?? 20}
            </div>
            {session?.user?.role === 'SUPERADMIN' && (
              <Link
                href="/admin"
                className="rounded-brutal border-2 border-neon bg-neon/15 px-3 py-1.5 text-xs font-black text-neon"
              >
                <Shield className="mr-1 inline h-3.5 w-3.5" /> Panel Admin
              </Link>
            )}
            <Link
              href="/commands"
              className="rounded-brutal border-2 border-white/20 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:border-electric hover:text-electric"
            >
              <Terminal className="mr-1 inline h-3.5 w-3.5" /> Commands
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              className="rounded-brutal border-2 border-white/20 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:border-hot hover:text-hot"
            >
              <LogOut className="mr-1 inline h-3.5 w-3.5" /> Keluar
            </button>
          </div>
        </GlassPanel>
      </header>

      {msg && (
        <div
          className={`mb-6 rounded-brutal border-2 p-4 text-sm font-black ${msgType === 'error' ? 'border-hot bg-hot/10 text-hot' : styles.dashError}`}
          role={msgType === 'error' ? 'alert' : 'status'}
        >
          {msg}
        </div>
      )}

      {dashboardError && (
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-brutal border-2 border-hot bg-hot/10 p-4 text-sm text-hot"
          role="alert"
        >
          <p>
            Gagal memperbarui data dashboard: {dashboardError}
          </p>

          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={dashboardLoading}
            className="rounded-brutal border-2 border-hot px-3 py-2 font-bold transition hover:bg-hot hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {dashboardLoading && (
        <p className="mb-4 text-xs text-zinc-400" role="status">
          Memperbarui data dashboard...
        </p>
      )}

      {/* AREA 4 — Usage hari ini (AI vs Download, di atas agar terlihat) */}
      <section className="mb-8" aria-labelledby="usage-title">
        <GlassPanel className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="usage-title" className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-white">
              <Gauge className="h-4 w-4 text-neon" /> Pemakaian Hari Ini
            </h2>
            <span className="font-mono text-sm font-black text-neon">{meteredUsage} / {quotaMax || 0} ({quotaPct}%) • {usage} total cmd</span>
          </div>
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1">
                <span>AI Used</span>
                <span className="font-mono">{aiUsed} / {dailyAiLimit}</span>
              </div>
              <div className="h-3 w-full border-2 border-white/20 bg-void">
                <div
                  className="h-full bg-electric transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${aiPct}%` }}
                  role="progressbar"
                  aria-valuenow={aiUsed}
                  aria-valuemin={0}
                  aria-valuemax={dailyAiLimit}
                  aria-label="Kuota AI harian terpakai"
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1">
                <span>Download Used</span>
                <span className="font-mono">{dlUsed} / {dailyDlLimit}</span>
              </div>
              <div className="h-3 w-full border-2 border-white/20 bg-void">
                <div
                  className="h-full bg-neon transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${dlPct}%` }}
                  role="progressbar"
                  aria-valuenow={dlUsed}
                  aria-valuemin={0}
                  aria-valuemax={dailyDlLimit}
                  aria-label="Kuota download harian terpakai"
                />
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs text-zinc-400">Dihitung dari perintah AI dan download yang dipakai semua bot kamu hari ini. Kuota direset tiap hari (zona WIB).</p>
        </GlassPanel>
      </section>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        {/* AREA 2 — Sewa Bot: nomor owner, tanpa pairing */}
        <section aria-labelledby="sewa-title">
          <GlassPanel className="h-full p-6 shadow-brutal-cyan">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="sewa-title" className="flex items-center gap-2 text-lg font-black text-white">
                <Users className="h-5 w-5 text-electric" /> Sewa Bot Grup
              </h2>
              <StatusBadge tone={sewaSub ? 'neon' : 'hot'}>
                {sewaSub ? `AKTIF s/d ${tanggal(sewaSub.expiredAt)}` : 'BELUM BERLANGGANAN'}
              </StatusBadge>
            </div>
            <p className="mb-4 text-xs text-zinc-400">
              Bot memakai <strong className="text-electric">nomor milik owner</strong>. Kamu tidak perlu pairing — cukup daftar grup lalu aktifkan.
            </p>

            {sewaSub && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startSewa(sewaGroup);
                }}
                className="mb-4 flex flex-wrap gap-2"
              >
                <label htmlFor="sewa-gid" className="sr-only">Group JID</label>
                <input
                  id="sewa-gid"
                  type="text"
                  value={sewaGroup}
                  onChange={(e) => setSewaGroup(e.target.value)}
                  placeholder="12036...@g.us"
                  className="min-w-0 flex-1 rounded-brutal border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-electric focus:outline-none"
                />
                <BrutalButton type="submit" disabled={sewaBusy} variant="secondary">
                  <Rocket className="h-4 w-4" /> {sewaBusy ? 'Mengaktifkan...' : 'Aktifkan'}
                </BrutalButton>
              </form>
            )}

            <div className="space-y-2">
              {rentals.length ? rentals.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-brutal border border-white/15 bg-void/80 p-3">
                  <div>
                    <div className="font-mono text-sm font-bold text-white">{r.groupJid}</div>
                    <div className="text-xs text-zinc-400">Nomor owner • aktif s/d {tanggal(r.expiredAt)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone="neon">TERSEWA</StatusBadge>
                    {editingRentalId === r.id ? (
                      <>
                        <input
                          type="text"
                          value={newGroupJid}
                          onChange={(e) => setNewGroupJid(e.target.value)}
                          placeholder="12036...@g.us"
                          aria-label="Group JID baru untuk rental"
                          className="rounded-brutal border-2 border-white/20 bg-void px-3 py-1.5 text-xs text-white focus:border-electric focus:outline-none w-40"
                        />
                        <BrutalButton
                          onClick={() => updateRental(r.id)}
                          disabled={configBusy === r.id}
                          variant="ghost"
                          className="text-xs px-3"
                        >
                          {configBusy === r.id ? 'Menyimpan...' : 'Simpan'}
                        </BrutalButton>
                        <BrutalButton
                          onClick={() => { setEditingRentalId(null); setNewGroupJid(''); }}
                          variant="ghost"
                          className="text-xs px-3 opacity-50"
                        >
                          Batal
                        </BrutalButton>
                      </>
                    ) : (
                      <>
                        <BrutalButton
                          onClick={() => startSewa(r.groupJid)}
                          disabled={sewaBusy}
                          variant="ghost"
                          className="text-xs px-3"
                        >
                          Pastikan Aktif
                        </BrutalButton>
                        <BrutalButton
                          onClick={() => { setEditingRentalId(r.id); setNewGroupJid(r.groupJid); }}
                          variant="ghost"
                          className="text-xs px-3"
                        >
                          Ubah JID
                        </BrutalButton>
                      </>
                    )}
                  </div>
                </div>
              )) : (
                <p className="text-sm text-zinc-400">Belum ada grup tersewa. Beli paket Sewa Bot di bawah lalu daftar Group JID.</p>
              )}
            </div>
          </GlassPanel>
        </section>

        {/* AREA 3 — Jadibot: nomor sendiri + pairing SSE */}
        <section aria-labelledby="jadi-title">
          <GlassPanel className="h-full p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="jadi-title" className="flex items-center gap-2 text-lg font-black text-white">
                <Smartphone className="h-5 w-5 text-neon" /> Jadibot Nomor Sendiri
              </h2>
              <StatusBadge tone={jadiSub ? 'neon' : 'hot'}>
                {jadiSub ? `AKTIF s/d ${tanggal(jadiSub.expiredAt)}` : 'BELUM BERLANGGANAN'}
              </StatusBadge>
            </div>
            <p className="mb-4 text-xs text-zinc-400">
              Pakai nomor WhatsApp kamu sendiri. Setelah worker jalan, masukkan 8-digit pairing code dari aplikasi WhatsApp.
            </p>

            <form onSubmit={startJadibot} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="jadi-phone" className="mb-1 block text-xs font-bold text-zinc-400">Nomor WA (628...)</label>
                <input
                  id="jadi-phone"
                  type="text"
                  required
                  disabled={busy || !jadiSub}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="6281234567890"
                  className="w-full rounded-brutal border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jadi-name" className="mb-1 block text-xs font-bold text-zinc-400">Nama Bot</label>
                <input
                  id="jadi-name"
                  type="text"
                  disabled={busy || !jadiSub}
                  value={botName}
                  onChange={(e) => setBotName(e.target.value)}
                  className="w-full rounded-brutal border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jadi-prefix" className="mb-1 block text-xs font-bold text-zinc-400">Prefix</label>
                <input
                  id="jadi-prefix"
                  type="text"
                  maxLength={3}
                  disabled={busy || !jadiSub}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="w-full rounded-brutal border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jadi-gemini" className="mb-1 block text-xs font-bold text-zinc-400">Gemini Key (opsional)</label>
                <input
                  id="jadi-gemini"
                  type="password"
                  disabled={busy || !jadiSub}
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  className="w-full rounded-brutal border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-electric focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="jadi-openai" className="mb-1 block text-xs font-bold text-zinc-400">OpenAI Key (opsional)</label>
                <input
                  id="jadi-openai"
                  type="password"
                  disabled={busy || !jadiSub}
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  className="w-full rounded-brutal border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-electric focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <BrutalButton type="submit" disabled={busy || !jadiSub} className="w-full">
                  <Play className="h-4 w-4" /> {busy ? 'Menyalakan...' : 'Start & Minta Pairing Code'}
                </BrutalButton>
              </div>
            </form>

            {(pairingCode || liveLog) && (
              <TerminalWindow
                label="PAIRING"
                status={pairingCode ? 'PAIRING_CODE_READY' : 'CONNECTING...'}
                className="mt-4"
              >
                <div className="text-xs font-bold uppercase text-zinc-400">8-Digit Pairing Code</div>
                <div className="my-1 flex flex-wrap items-center justify-between gap-3 font-mono text-3xl font-black tracking-[0.25em] text-electric">
                  <span>{pairingCode || 'MENUNGGU...'}</span>
                  {pairingCode && (
                    <BrutalButton
                      type="button"
                      onClick={handleCopyPairing}
                      variant="secondary"
                      className="text-xs px-3 py-1.5"
                    >
                      {copiedPairing === 'KODE' ? 'Tersalin!' : 'Salin Kode'}
                    </BrutalButton>
                  )}
                </div>
                <div className="truncate font-mono text-xs text-zinc-400">{liveLog}</div>
              </TerminalWindow>
            )}

            <div className="mt-4 space-y-2">
              {instances.length ? instances.map((inst) => (
                <div key={inst.id} className="flex flex-wrap items-center justify-between gap-2 rounded-brutal border border-white/15 bg-void/80 p-3">
                  <div>
                    <div className="font-bold text-white">{inst.subscription?.plan?.name || 'Bot Instance'}</div>
                    <div className="font-mono text-xs text-zinc-400">{inst.phoneNumber} • {inst.status}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {editingInstanceId === inst.id ? (
                      <>
                        <input
                          type="text"
                          value={newBotName}
                          onChange={(e) => setNewBotName(e.target.value)}
                          placeholder="Nama Bot"
                          aria-label="Nama bot baru"
                          className="rounded-brutal border-2 border-white/20 bg-void px-3 py-1.5 text-xs text-white focus:border-electric focus:outline-none w-32"
                        />
                        <input
                          type="text"
                          value={newPrefix}
                          onChange={(e) => setNewPrefix(e.target.value)}
                          maxLength={3}
                          placeholder="."
                          aria-label="Prefix bot baru"
                          className="rounded-brutal border-2 border-white/20 bg-void px-3 py-1.5 text-xs text-white focus:border-electric focus:outline-none w-16"
                        />
                        <BrutalButton
                          onClick={() => updateInstanceConfig(inst.id)}
                          disabled={configBusy === inst.id}
                          variant="ghost"
                          className="text-xs px-3"
                        >
                          {configBusy === inst.id ? 'Menyimpan...' : 'Simpan'}
                        </BrutalButton>
                        <BrutalButton
                          onClick={() => { setEditingInstanceId(null); setNewBotName(''); setNewPrefix(''); }}
                          variant="ghost"
                          className="text-xs px-3 opacity-50"
                        >
                          Batal
                        </BrutalButton>
                      </>
                    ) : (
                      <>
                        {(inst.status === 'CONNECTED' || inst.status === 'PAIRING') && (
                          <button
                            onClick={() => stopInstance(inst.id)}
                            disabled={stopBusy === inst.id}
                            className="rounded-brutal border border-hot/50 bg-hot/15 px-3 py-1.5 text-xs font-bold text-hot hover:bg-hot hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Square className="mr-1 inline h-3 w-3" /> {stopBusy === inst.id ? 'Stopping...' : 'Stop'}
                          </button>
                        )}
                        {(inst.status === 'STOPPED' || inst.status === 'ERROR') && (
                          <BrutalButton
                            onClick={() => restartInstance(inst.id)}
                            disabled={restartBusy === inst.id || !jadiSub}
                            variant="secondary"
                            className="text-xs px-3 py-1.5"
                          >
                            {restartBusy === inst.id ? 'Restarting...' : 'Restart'}
                          </BrutalButton>
                        )}
                        <BrutalButton
                          onClick={() => {
                            setEditingInstanceId(inst.id);
                            setNewBotName('');
                            setNewPrefix('.');
                          }}
                          variant="ghost"
                          className="text-xs px-3"
                        >
                          Ubah Config
                        </BrutalButton>
                        <p className="text-xs text-zinc-400">Ubah nama/prefix lalu restart bot.</p>
                      </>
                    )}
                  </div>
                </div>
              )) : (
                <p className="text-sm text-zinc-400">Belum ada instance Jadibot.</p>
              )}
            </div>
          </GlassPanel>
        </section>
      </div>

      {/* AREA 5 — Paket & riwayat transaksi */}
      <section className="mb-8" aria-labelledby="plans-title">
        <GlassPanel className="p-6">
          <h2 id="plans-title" className="mb-1 flex items-center gap-2 text-lg font-black text-white">
            <CreditCard className="h-5 w-5 text-neon" /> Paket Langganan
          </h2>
          <p className="mb-4 text-xs text-zinc-400">Maksimal 6 bulan / 180 hari. Bayar via Tripay QRIS.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Trial / gratis (priceIdr === 0) */}
            {data.plans?.filter((p) => p.priceIdr === 0 && p.isActive).map((plan) => {
              const isSewa = plan.type === 'SEWA_BOT';
              const gid = groupJids[plan.id] || '';
              const gidOk = !isSewa || gid.trim().endsWith('@g.us');
              const alreadyClaimed = Boolean(data.user?.hasUsedTrial) || data.subscriptions?.some(
                (s) => s.plan?.priceIdr === 0
              );
              return (
                <GlassPanel key={plan.id} className="flex flex-col justify-between p-4 bg-neon/10 border-neon/30">
                  <div>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-black ${isSewa ? 'bg-electric/20 text-electric' : 'bg-neon/20 text-neon'}`}>
                      {isSewa ? 'SEWA BOT • TRIAL' : 'JADIBOT • TRIAL'}
                    </span>
                    <h3 className="mt-2 text-base font-black text-white">{plan.name}</h3>
                    <p className="text-xs text-zinc-400">Durasi {plan.durationDays} hari • Gratis (1x per user)</p>
                    <div className="my-3 text-2xl font-black text-neon">Gratis</div>
                  </div>
                  <div className="space-y-2">
                    {isSewa && !alreadyClaimed && (
                      <div>
                        <label htmlFor={`trial-gid-${plan.id}`} className="mb-1 block text-xs font-bold uppercase text-zinc-400">Group JID</label>
                        <input
                          id={`trial-gid-${plan.id}`}
                          type="text"
                          value={gid}
                          onChange={(e) => setGroupJids((current) => ({
  ...current,
  [plan.id]: e.target.value
}))}
                          placeholder="12036...@g.us"
                          className="w-full rounded-brutal border-2 border-white/20 bg-void px-3 py-1.5 text-xs text-white focus:border-electric focus:outline-none"
                        />
                        {gid.trim() && !gidOk && (
                          <p className="mt-1 text-xs font-bold text-hot">Harus berakhiran @g.us</p>
                        )}
                      </div>
                    )}
                    {alreadyClaimed ? (
                      <BrutalButton disabled variant="ghost" className="w-full opacity-50">
                        Sudah Diaktifkan
                      </BrutalButton>
                    ) : (
                      <BrutalButton
                        onClick={() => activateTrial(plan.id, gid)}
                        disabled={trialBusy === plan.id || (isSewa && !gidOk)}
                        variant="secondary"
                        className="w-full"
                      >
                        {trialBusy === plan.id ? 'Mengaktifkan...' : 'Aktifkan Trial Gratis'}
                      </BrutalButton>
                    )}
                  </div>
                </GlassPanel>
              );
            })}
            {/* Paket berbayar */}
            {data.plans?.filter((p) => p.priceIdr > 0 && p.isActive).map((plan) => {
              const isSewa = plan.type === 'SEWA_BOT';
              const gid = groupJids[plan.id] || '';
              const gidOk = !isSewa || gid.trim().endsWith('@g.us');
              return (
                <GlassPanel key={plan.id} className="flex flex-col justify-between p-4">
                  <div>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-black ${isSewa ? 'bg-electric/20 text-electric' : 'bg-neon/20 text-neon'}`}>
                      {isSewa ? 'SEWA BOT • NOMOR OWNER' : 'JADIBOT • NOMOR SENDIRI'}
                    </span>
                    <h3 className="mt-2 text-base font-black text-white">{plan.name}</h3>
                    <p className="text-xs text-zinc-400">Durasi {plan.durationDays} hari</p>
                    <div className="my-3 text-2xl font-black text-neon">{rupiah(plan.priceIdr)}</div>
                  </div>
                  <div className="space-y-2">
                    {isSewa && (
                      <div>
                        <label htmlFor={`gid-${plan.id}`} className="mb-1 block text-xs font-bold uppercase text-zinc-400">Group JID</label>
                        <input
                          id={`gid-${plan.id}`}
                          type="text"
                          value={gid}
                          onChange={(e) => setGroupJids((current) => ({
  ...current,
  [plan.id]: e.target.value
}))}
                          placeholder="12036...@g.us"
                          className="w-full rounded-brutal border-2 border-white/20 bg-void px-3 py-1.5 text-xs text-white focus:border-electric focus:outline-none"
                        />
                        {gid.trim() && !gidOk && (
                          <p className="mt-1 text-xs font-bold text-hot">Harus berakhiran @g.us</p>
                        )}
                      </div>
                    )}
                    <BrutalButton
                      onClick={() => checkoutPlan(plan)}
                      disabled={checkoutBusy === plan.id || !gidOk}
                      variant="secondary"
                      className="w-full"
                    >
                      {checkoutBusy === plan.id ? 'Memproses...' : 'Bayar via QRIS'}
                    </BrutalButton>
                  </div>
                </GlassPanel>
              );
            })}
          </div>
        </GlassPanel>
      </section>

      <section aria-labelledby="tx-title">
        <GlassPanel className="p-6">
          <h2 id="tx-title" className="mb-4 flex items-center gap-2 text-lg font-black text-white">
            <Receipt className="h-5 w-5 text-neon" /> Riwayat Transaksi
          </h2>
          {data.transactions?.length ? (
            <div className="space-y-2 text-xs">
              {data.transactions.map((tx) => (
                <div key={tx.id} className="flex flex-wrap items-center justify-between gap-2 rounded-brutal border border-white/10 bg-void px-4 py-2.5">
                  <div>
                    <span className="font-bold text-white">{tx.plan?.name}</span>{' '}
                    <span className="font-mono text-zinc-400">({tx.orderId})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-neon">{rupiah(tx.amountIdr)}</span>
                    <StatusBadge tone={tx.status === 'PAID' ? 'neon' : 'electric'}>{tx.status}</StatusBadge>
                    {tx.status === 'PENDING' && tx.checkoutUrl && (
                      <a href={tx.checkoutUrl} target="_blank" rel="noopener noreferrer" className="rounded bg-neon px-2.5 py-1 font-black text-void">
                        Bayar
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-400">Belum ada transaksi.</p>
          )}
        </GlassPanel>
      </section>
    </main>
  );
}
