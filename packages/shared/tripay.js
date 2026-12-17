import crypto from 'crypto';

const BASE_URL =
  process.env.TRIPAY_MODE === 'production'
    ? 'https://tripay.co.id/api'
    : 'https://tripay.co.id/api-sandbox';

export function verifyTripaySignature(rawBody, incomingSignature) {
  const privateKey = process.env.TRIPAY_PRIVATE_KEY || '';
  if (!privateKey || !incomingSignature) return false;
  const expected = crypto.createHmac('sha256', privateKey).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(incomingSignature));
  } catch {
    return false;
  }
}

export async function createTripayTransaction({
  method = 'QRIS',
  merchantRef,
  amount,
  customerName,
  customerEmail,
  orderItems,
  returnUrl
}) {
  const apiKey = process.env.TRIPAY_API_KEY || '';
  const privateKey = process.env.TRIPAY_PRIVATE_KEY || '';
  const merchantCode = process.env.TRIPAY_MERCHANT_CODE || '';

  if (!apiKey || !privateKey || !merchantCode) {
    throw new Error('Konfigurasi Tripay (.env) belum diisi.');
  }

  const signature = crypto
    .createHmac('sha256', privateKey)
    .update(`${merchantCode}${merchantRef}${amount}`)
    .digest('hex');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let res;
  try {
    res = await fetch(`${BASE_URL}/transaction/create`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        method,
        merchant_ref: merchantRef,
        amount,
        customer_name: customerName,
        customer_email: customerEmail,
        order_items: orderItems,
        return_url: returnUrl,
        expired_time: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
        signature
      }),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Gagal membuat transaksi Tripay');
  }
  return data;
}
