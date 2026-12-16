import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../lib/auth.js';
import { prisma } from '../../../../lib/prisma.js';
import { findOwnedInstance } from '../../../../lib/instance-access.js';
import { encryptJson, decryptJson } from '../../../../../../../packages/shared/crypto.js';
import { orchFetch } from '../../../../lib/orchestrator.js';

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const access = await findOwnedInstance(params.id, session.user.id, session.user.role);
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await req.json();
  const { botName, prefix, apiKeys, restart } = body;

  const config = decryptJson(access.instance.configEnc);
  if (botName) config.botName = String(botName).trim().slice(0, 40);
  if (prefix) config.prefix = String(prefix).trim().slice(0, 3) || '.';
  if (apiKeys && typeof apiKeys === "object" && !Array.isArray(apiKeys)) {
    const cleanKeys = {};
    for (const [k, v] of Object.entries(apiKeys)) {
      if (typeof v === "string" && v.trim()) cleanKeys[k] = v.trim();
    }
    config.apiKeys = { ...(config.apiKeys || {}), ...cleanKeys };
    Object.assign(config, cleanKeys);
  }

  const updated = await prisma.botInstance.update({
    where: { id: access.instance.id },
    data: { configEnc: encryptJson(config) }
  });

  // Jika diminta restart, kirim config terbaru ke orchestrator agar worker
  // segera menggunakan nama/prefix/key baru tanpa menunggu restart manual.
  if (restart === true) {
    const orchRes = await orchFetch('/instances/start', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: access.instance.id,
        instanceId: access.instance.id,
        phoneNumber: access.instance.phoneNumber || '',
        expiredAtMs: access.instance.subscription?.expiredAt
          ? access.instance.subscription.expiredAt.getTime()
          : 0,
        botName: config.botName,
        prefix: config.prefix,
        apiKeys: config.apiKeys || { ...(config.GEMINI_API_KEY ? { GEMINI_API_KEY: config.GEMINI_API_KEY } : {}), ...(config.OPENAI_API_KEY ? { OPENAI_API_KEY: config.OPENAI_API_KEY } : {}) }
      })
    });
    if (!orchRes.ok) {
      const detail = await orchRes.text().catch(() => '');
      return NextResponse.json(
        { error: detail || 'Gagal me-restart worker di orchestrator.' },
        { status: orchRes.status }
      );
    }
  }

  return NextResponse.json({ ok: true, instance: updated, restarted: restart === true });
}
