'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bot, Play, Square, LogOut, Cpu, CreditCard, Shield, KeyRound,
  Activity, Users, Gauge, Receipt, Rocket, Smartphone
} from 'lucide-react';
import {
  GlassPanel,
  BrutalButton,
  StatusBadge,
  TerminalWindow
} from '../../components/ui';
import { parseInstanceEvent } from '../../lib/instance-sse.js';
import { validateGroupJid } from '../../lib/provisioning.js';

const isActive = (sub) => sub?.status === 'ACTIVE' && new Date(sub.expiredAt) > new Date();
const rupiah = (value) => `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
const tanggal = (value) => new Date(value).toLocaleDateString('id-ID');

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState(null);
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
  const [groupJids, setGroupJids] = useState({});
  const [checkoutBusy, setCheckoutBusy] = useState(null);
  const [stopBusy, setStopBusy] = useState(null);
  const streamRef = useRef(null);

  async function loadDashboard() {
    const res = await fetch('/api/dashboard');
    if (res.status === 401) {
      router.push('/login');
      return;
    }
    const json = await res.json();
    setData(json);
  }

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated') loadDashboard();
  }, [status]);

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
          loadDashboard();
        }
      }
    };

    for (const name of ['status', 'pairing', 'log']) {
      es.addEventListener(name, handle(name));
    }
    es.onmessage = handle('message');
    es.onerror = () => {
      es.close();
      if (streamRef.current === es) streamRef.current = null;
    };
  }

  async function startJadibot(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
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
      setMsg('Worker Jadibot dimulai. Masukkan 8-digit pairing code di WhatsApp kamu.');
      connectSse(json.instance.id);
      await loadDashboard();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function startSewa(groupJid) {
    const gid = String(groupJid || sewaGroup).trim().toLowerCase();
    const invalid = validateGroupJid(gid);
    if (invalid) {
      setMsg(invalid);
      return;
    }
    setSewaBusy(true);
    setMsg('');
    try {
      const res = await fetch('/api/instances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'SEWA_BOT', groupJid: gid, botName, prefix })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengaktifkan Sewa Bot');
      setSewaGroup('');
      setMsg('Sewa Bot aktif memakai nomor owner. Tidak perlu pairing code.');
      await loadDashboard();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSewaBusy(false);
    }
  }

  async function stopInstance(id) {
    if (stopBusy) return;
    setStopBusy(id);
    setMsg('');
    try {
      const res = await fetch(`/api/instances/${id}/stop`, { method: 'POST' });
      if (!res.ok) throw new Error('Gagal menghentikan instance');
      await loadDashboard();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setStopBusy(null);
    }
  }

  async function checkoutPlan(plan) {
    setMsg('');
    const gid = (groupJids[plan.id] || '').trim();
    if (plan.type === 'SEWA_BOT' && validateGroupJid(gid)) {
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
        setMsg(json.error || 'Checkout gagal');
        return;
      }
      await loadDashboard();
      if (json.tripay?.checkout_url) {
        window.open(json.tripay.checkout_url, '_blank');
      } else {
        setMsg('Transaksi dibuat! Cek riwayat transaksi di bawah.');
      }
    } catch (err) {
      setMsg(err.message || 'Checkout gagal');
    } finally {
      setCheckoutBusy(null);
    }
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center font-mono text-sm text-neon">
        Memuat Dashboard ArabsBot...
      </div>
    );
  }

  const sewaSub = data.subscriptions?.find(
    (s) => s.plan?.type === 'SEWA_BOT' && isActive(s)
  );
  const jadiSub = data.subscriptions?.find(
    (s) => s.plan?.type === 'JADIBOT' && isActive(s)
  );
  const quotaMax = (jadiSub?.plan?.dailyAiLimit || 0) + (jadiSub?.plan?.dailyDlLimit || 0) || 1000;
  const usage = data.usageToday || 0;
  const quotaPct = Math.min(100, Math.round((usage / quotaMax) * 100));
  const rentals = data.rentals || [];
  const instances = data.instances || [];

  return (
    <main data-console="user" className="mx-auto max-w-6xl px-5 py-8">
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
            <div className="flex items-center gap-2 rounded-xl border-2 border-white/20 bg-void px-3 py-1.5 text-xs font-bold text-zinc-300">
              <Activity className="h-3.5 w-3.5 text-neon" /> Paket aktif:{' '}
              {[sewaSub && 'Sewa Bot', jadiSub && 'Jadibot'].filter(Boolean).join(' + ') || '—'}
            </div>
            <div className="rounded-xl border-2 border-electric/50 bg-electric/10 px-3 py-1.5 text-xs font-black text-electric">
              <Cpu className="mr-1 inline h-3.5 w-3.5" />
              Slot VPS: {data.slots?.active ?? 0} / {data.slots?.max ?? 20}
            </div>
            {session?.user?.role === 'SUPERADMIN' && (
              <Link
                href="/admin"
                className="rounded-xl border-2 border-neon bg-neon/15 px-3 py-1.5 text-xs font-black text-neon"
              >
                <Shield className="mr-1 inline h-3.5 w-3.5" /> Panel Admin
              </Link>
            )}
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              className="rounded-xl border-2 border-white/20 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:border-hot hover:text-hot"
            >
              <LogOut className="mr-1 inline h-3.5 w-3.5" /> Keluar
            </button>
          </div>
        </GlassPanel>
      </header>

      {msg && (
        <div className="mb-6 rounded-xl border-2 border-electric bg-electric/10 px-4 py-3 text-sm font-bold text-electric" role="status">
          {msg}
        </div>
      )}

      {/* AREA 4 — Usage hari ini (ringkas, di atas agar terlihat) */}
      <section className="mb-8" aria-labelledby="usage-title">
        <GlassPanel className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="usage-title" className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-white">
              <Gauge className="h-4 w-4 text-neon" /> Pemakaian Hari Ini
            </h2>
            <span className="font-mono text-sm font-black text-neon">{usage} / {quotaMax} ({quotaPct}%)</span>
          </div>
          <div className="h-4 w-full border-2 border-white/20 bg-void">
            <div
              className="h-full bg-neon transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${quotaPct}%` }}
              role="progressbar"
              aria-valuenow={usage}
              aria-valuemin={0}
              aria-valuemax={quotaMax}
              aria-label="Kuota harian terpakai"
            />
          </div>
          <p className="mt-2 text-xs text-zinc-400">Dihitung dari perintah AI dan download yang dipakai semua bot kamu hari ini.</p>
        </GlassPanel>
      </section>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        {/* AREA 2 — Sewa Bot: nomor owner, tanpa pairing */}
        <section aria-labelledby="sewa-title">
          <GlassPanel className="h-full p-6" style={{ boxShadow: '5px 5px 0px 0px #FB923C' }}>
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
                  className="min-w-0 flex-1 rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-electric focus:outline-none"
                />
                <BrutalButton type="submit" disabled={sewaBusy} variant="secondary">
                  <Rocket className="h-4 w-4" /> {sewaBusy ? 'Mengaktifkan...' : 'Aktifkan'}
                </BrutalButton>
              </form>
            )}

            <div className="space-y-2">
              {rentals.length ? rentals.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-void/80 p-3">
                  <div>
                    <div className="font-mono text-sm font-bold text-white">{r.groupJid}</div>
                    <div className="text-xs text-zinc-400">Nomor owner • aktif s/d {tanggal(r.expiredAt)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone="neon">TERSEWA</StatusBadge>
                    <BrutalButton
                      onClick={() => startSewa(r.groupJid)}
                      disabled={sewaBusy}
                      variant="ghost"
                      className="text-xs px-3"
                    >
                      Pastikan Aktif
                    </BrutalButton>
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
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="6281234567890"
                  className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jadi-name" className="mb-1 block text-xs font-bold text-zinc-400">Nama Bot</label>
                <input
                  id="jadi-name"
                  type="text"
                  value={botName}
                  onChange={(e) => setBotName(e.target.value)}
                  className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jadi-prefix" className="mb-1 block text-xs font-bold text-zinc-400">Prefix</label>
                <input
                  id="jadi-prefix"
                  type="text"
                  maxLength={3}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jadi-gemini" className="mb-1 block text-xs font-bold text-zinc-400">Gemini Key (opsional)</label>
                <input
                  id="jadi-gemini"
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-electric focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="jadi-openai" className="mb-1 block text-xs font-bold text-zinc-400">OpenAI Key (opsional)</label>
                <input
                  id="jadi-openai"
                  type="password"
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-electric focus:outline-none"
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
                <div className="my-1 font-mono text-3xl font-black tracking-[0.25em] text-electric">
                  {pairingCode || 'MENUNGGU...'}
                </div>
                <div className="truncate font-mono text-xs text-zinc-500">{liveLog}</div>
              </TerminalWindow>
            )}

            <div className="mt-4 space-y-2">
              {instances.length ? instances.map((inst) => (
                <div key={inst.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-void/80 p-3">
                  <div>
                    <div className="font-bold text-white">{inst.subscription?.plan?.name || 'Bot Instance'}</div>
                    <div className="font-mono text-xs text-zinc-400">{inst.phoneNumber} • {inst.status}</div>
                  </div>
                  <button
                    onClick={() => stopInstance(inst.id)}
                    disabled={stopBusy === inst.id}
                    className="rounded-lg border border-hot/50 bg-hot/15 px-3 py-1.5 text-xs font-bold text-hot hover:bg-hot hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Square className="mr-1 inline h-3 w-3" /> {stopBusy === inst.id ? 'Stopping...' : 'Stop'}
                  </button>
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
            {data.plans?.filter((p) => p.priceIdr > 0).map((plan) => {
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
                          onChange={(e) => setGroupJids({ ...groupJids, [plan.id]: e.target.value })}
                          placeholder="12036...@g.us"
                          className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-1.5 text-xs text-white focus:border-electric focus:outline-none"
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
                <div key={tx.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-void px-4 py-2.5">
                  <div>
                    <span className="font-bold text-white">{tx.plan?.name}</span>{' '}
                    <span className="font-mono text-zinc-400">({tx.orderId})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-neon">{rupiah(tx.amountIdr)}</span>
                    <StatusBadge tone={tx.status === 'PAID' ? 'neon' : 'electric'}>{tx.status}</StatusBadge>
                    {tx.status === 'PENDING' && tx.checkoutUrl && (
                      <a href={tx.checkoutUrl} target="_blank" rel="noreferrer" className="rounded bg-neon px-2.5 py-1 font-black text-void">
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
