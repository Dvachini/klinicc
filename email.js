export const sendOtp = async (email, code) => {
  if (!process.env.EMAIL_API_URL || !process.env.EMAIL_API_TOKEN) throw new Error('Perkhidmatan e-mel belum dikonfigurasi.');
  const response = await fetch(process.env.EMAIL_API_URL, { method: 'POST', headers: { Authorization: `Bearer ${process.env.EMAIL_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ to: email, subject: 'Kod keselamatan KLINI.CC', text: `Kod anda: ${code}. Kod luput dalam 10 minit.` }), signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error('OTP gagal dihantar.');
};
