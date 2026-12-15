'use client';
import { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bot, Play, Square, LogOut, Cpu, CreditCard, Shield } from 'lucide-react';

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [phone, setPhone] = useState('');
  const [botName, setBotName] = useState('ArabsBot MD');
  const [prefix, setPrefix] = useState('.');
  const [pairingCode, setPairingCode] = useState('');
  const [liveLog, setLiveLog] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [groupJid, setGroupJid] = useState('');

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

  function connectSse(instanceId) {
    setPairingCode('');
    setLiveLog('Menghubungkan ke orchestrator...');
    const es = new EventSource(`/api/instances/${instanceId}/stream`);
    es.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (payload.type === 'pairing_code') setPairingCode(payload.code);
        if (payload.line) setLiveLog(payload.line);
        if (payload.type === 'connected') loadDashboard();
      } catch {
        setLiveLog(ev.data);
      }
    };
    es.onerror = () => es.close();
  }

  async function startJadibot(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      const res = await fetch('/api/instances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, botName, prefix })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal start Jadibot');
      setMsg('Worker dimulai! Tunggu 8-digit Pairing Code muncul...');
      connectSse(json.instance.id);
      await loadDashboard();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function stopInstance(id) {
    await fetch(`/api/instances/${id}/stop`, { method: 'POST' });
    await loadDashboard();
  }

  async function checkoutPlan(plan) {
    setMsg('');
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planId: plan.id,
        method: 'QRIS',
        groupJid: plan.type === 'SEWA_BOT' ? groupJid : undefined
      })
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error || 'Checkout gagal');
      return;
    }
    if (json.tripay?.checkout_url) {
      window.open(json.tripay.checkout_url, '_blank');
    } else {
      setMsg('Transaksi dibuat! Cek halaman pembayaran.');
    }
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center font-mono text-sm text-neon">
        Memuat Dashboard ArabsBot...
      </div>
    );
  }

  const activeSub = data.subscriptions?.find(
    (s) => s.status === 'ACTIVE' && new Date(s.expiresAt) > new Date()
  );

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      {/* Header */}
      <header className="glass-brutal mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-6 py-4">
        <div className="flex items-center gap-3">
          <Bot className="h-7 w-7 text-neon" />
          <div>
            <h1 className="text-lg font-black text-white">ArabsBot Dashboard</h1>
            <p className="text-xs text-zinc-400">{session?.user?.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border-2 border-electric/50 bg-electric/10 px-3 py-1.5 text-xs font-black text-electric">
            <Cpu className="mr-1 inline h-3.5 w-3.5" />
            Slot VPS: {data.slots?.active ?? 0} / {data.slots?.max ?? 20}
          </div>
          {session?.user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              className="rounded-xl border-2 border-neon bg-neon/15 px-3 py-1.5 text-xs font-black text-neon"
            >
              <Shield className="mr-1 inline h-3.5 w-3.5" /> Admin
            </Link>
          )}
          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className="rounded-xl border-2 border-white/20 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:border-hot hover:text-hot"
          >
            <LogOut className="mr-1 inline h-3.5 w-3.5" /> Keluar
          </button>
        </div>
      </header>

      {msg && (
        <div className="mb-6 rounded-xl border-2 border-electric bg-electric/10 px-4 py-3 text-sm font-bold text-electric">
          {msg}
        </div>
      )}

      {/* Top Grid */}
      <div className="mb-8 grid gap-6 lg:grid-cols-12">
        {/* Jadibot Launcher */}
        <section className="glass-brutal rounded-2xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-black text-white">Launch Jadibot (8-Digit Pairing)</h2>
            {activeSub ? (
              <span className="rounded-lg bg-neon/20 px-2.5 py-1 text-xs font-black text-neon">
                AKTIF s/d {new Date(activeSub.expiresAt).toLocaleDateString('id-ID')}
              </span>
            ) : (
              <span className="rounded-lg bg-hot/20 px-2.5 py-1 text-xs font-black text-hot">
                TIDAK ADA PAKET AKTIF
              </span>
            )}
          </div>

          <form onSubmit={startJadibot} className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-bold text-zinc-400">Nomor WA (628...)</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="6281234567890"
                className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-bold text-zinc-400">Nama Bot</label>
              <input
                type="text"
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-bold text-zinc-400">Prefix</label>
              <input
                type="text"
                maxLength={3}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                className="w-full rounded-xl border-2 border-white/20 bg-void px-3 py-2 text-sm text-white focus:border-neon focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={busy || !activeSub}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-white bg-neon px-5 py-2.5 text-sm font-black text-void shadow-brutal-white disabled:opacity-40"
              >
                <Play className="h-4 w-4" /> {busy ? 'Menyalakan...' : 'Start & Minta Pairing Code'}
              </button>
            </div>
          </form>

          {(pairingCode || liveLog) && (
            <div className="mt-5 rounded-xl border-2 border-electric bg-void p-4">
              <div className="text-xs font-bold uppercase text-zinc-400">8-Digit Pairing Code</div>
              <div className="my-1 font-mono text-3xl font-black tracking-[0.25em] text-electric">
                {pairingCode || 'MENUNGGU...'}
              </div>
              <div className="truncate font-mono text-xs text-zinc-500">{liveLog}</div>
            </div>
          )}
        </section>

        {/* Active Instances */}
        <section className="glass-brutal rounded-2xl p-6 lg:col-span-5" style={{ boxShadow: '5px 5px 0px 0px #22D3EE' }}>
          <h2 className="mb-4 text-xl font-black text-white">Bot Kamu</h2>
          <div className="space-y-3">
            {data.instances?.length ? (
              data.instances.map((inst) => (
                <div key={inst.id} className="flex items-center justify-between rounded-xl border border-white/15 bg-void/80 p-3.5">
                  <div>
                    <div className="font-bold text-white">{inst.botName}</div>
                    <div className="font-mono text-xs text-zinc-400">{inst.phoneNumber} • {inst.status}</div>
                  </div>
                  <button
                    onClick={() => stopInstance(inst.id)}
                    className="rounded-lg border border-hot/50 bg-hot/15 px-3 py-1.5 text-xs font-bold text-hot hover:bg-hot hover:text-white"
                  >
                    <Square className="mr-1 inline h-3 w-3" /> Stop
                  </button>
                </div>
              ))
            ) : (
              <p className="text-sm text-zinc-400">Belum ada instance bot berjalan.</p>
            )}
          </div>
        </section>
      </div>

      {/* Pricing / Checkout */}
      <section className="glass-brutal rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-black text-white">
            <CreditCard className="h-5 w-5 text-neon" /> Paket Langganan (Max 6 Bulan / 180 Hari)
          </h2>
          <input
            type="text"
            value={groupJid}
            onChange={(e) => setGroupJid(e.target.value)}
            placeholder="Isi Group JID (12036...@g.us) jika pilih Sewa Bot"
            className="w-full max-w-sm rounded-xl border-2 border-white/20 bg-void px-3 py-1.5 text-xs text-white focus:border-electric focus:outline-none"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.plans
            ?.filter((p) => p.priceIdr > 0)
            .map((plan) => (
              <div key={plan.id} className="flex flex-col justify-between rounded-xl border-2 border-white/15 bg-void/80 p-4">
                <div>
                  <span className="rounded bg-electric/20 px-2 py-0.5 text-[11px] font-black text-electric">
                    {plan.type}
                  </span>
                  <h3 className="mt-2 text-lg font-black text-white">{plan.name}</h3>
                  <p className="text-xs text-zinc-400">Durasi {plan.durationDays} hari</p>
                  <div className="my-3 text-2xl font-black text-neon">
                    Rp {plan.priceIdr.toLocaleString('id-ID')}
                  </div>
                </div>
                <button
                  onClick={() => checkoutPlan(plan)}
                  className="w-full rounded-xl border-2 border-white bg-surface py-2 text-xs font-black text-white transition hover:border-neon hover:bg-neon hover:text-void"
                >
                  Bayar via Tripay QRIS
                </button>
              </div>
            ))}
        </div>
      </section>
    </main>
  );
}
