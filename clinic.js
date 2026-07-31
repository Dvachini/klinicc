export const cleanText = (value, name, min, max) => {
  const text = String(value || '').trim();
  if (text.length < min || text.length > max) throw Object.assign(new Error(`${name} mesti ${min}–${max} aksara.`), { status: 400 });
  return text;
};

export const cleanDateRange = (startsAt, endsAt) => {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) throw Object.assign(new Error('Julat masa tidak sah.'), { status: 400 });
  return { startsAt: start, endsAt: end };
};

export const canManageClinic = (membership) => membership?.status === 'active' && ['owner', 'admin'].includes(membership.role);
