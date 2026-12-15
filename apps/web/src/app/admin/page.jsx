'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Shield, ArrowLeft, Square } from 'lucide-react';

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState(null);

  async function load() {
    const res = await fetch('/api/admin/overview');
    if (res.status === 401 || res.status === 403) {
      router.push('/dashboard');
      return;
    }
    setData(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function forceStop(instanceId) {
    await fetch('/api/admin/overview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'FORCE_STOP', instanceId })
    });
    load();
  }

  if (!data) {
    return <div className="p-10 font-mono text-sm text-neon">Memuat SuperAdmin...</div>;
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-2xl font-black text-white">
          <Shield className="h-6 w-6 text-neon" /> SuperAdmin Panel
        </h1>
        <Link href="/dashboard" className="rounded-xl border border-white/20 px-3 py-1.5 text-xs font-bold text-zinc-300">
          <ArrowLeft className="mr-1 inline h-3.5 w-3.5" /> Kembali
        </Link>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="glass-brutal rounded-2xl p-5">
          <div className="text-xs font-bold text-zinc-400">TOTAL USER</div>
          <div className="mt-1 text-3xl font-black text-white">{data.usersCount}</div>
        </div>
        <div className="glass-brutal rounded-2xl p-5">
          <div className="text-xs font-bold text-zinc-400">SUBSCRIPTION AKTIF</div>
          <div className="mt-1 text-3xl font-black text-neon">{data.activeSubs}</div>
        </div>
        <div className="glass-brutal rounded-2xl p-5">
          <div className="text-xs font-bold text-zinc-400">SLOT VPS TERPAKAI</div>
          <div className="mt-1 text-3xl font-black text-electric">
            {data.slots?.active ?? 0} / {data.slots?.max ?? 20}
          </div>
        </div>
      </div>

      <section className="glass-brutal rounded-2xl p-6">
        <h2 className="mb-4 text-lg font-black text-white">Daftar Worker Bot</h2>
        <div className="space-y-2">
          {data.instances?.map((inst) => (
            <div key={inst.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-void/80 px-4 py-3 text-xs">
              <div>
                <span className="font-bold text-white">{inst.botName}</span>{' '}
                <span className="text-zinc-400">({inst.phoneNumber}) — {inst.user?.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-electric">{inst.status}</span>
                <button
                  onClick={() => forceStop(inst.id)}
                  className="rounded border border-hot/50 bg-hot/15 px-2.5 py-1 font-bold text-hot"
                >
                  <Square className="mr-1 inline h-3 w-3" /> Force Stop
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
