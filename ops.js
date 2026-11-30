// Klinik AI Ops: logik tulen (tiada DB) untuk draf mesej pesakit.
// Prinsip: draf sahaja, staf kaunter approve, guna fakta dari konteks klinik sahaja.

const myOffsetMs = 8 * 60 * 60 * 1000;
const dayMs = 24 * 60 * 60 * 1000;
const sixMonthsMs = 182 * dayMs;
const defaultEscalate = ['sakit teruk', 'bengkak', 'demam', 'berdarah', 'darah', 'jatuh', 'patah', 'kemalangan', 'aduan', 'complain', 'marah', 'kecemasan', 'emergency', 'swelling', 'bleeding'];

const invalid = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const cleanString = (value, name, min, max) => {
  if (value == null) value = '';
  if (typeof value !== 'string') invalid(`${name} tidak sah.`);
  const text = value.trim();
  if (text.length < min || text.length > max) invalid(`${name} mesti ${min}–${max} aksara.`);
  return text;
};
const cleanList = (value, name, max) => {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > max) invalid(`${name} tidak sah.`);
  return value;
};

export const cleanOpsContext = (value = {}) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Konteks klinik tidak sah.');
  const prices = cleanList(value.prices, 'Senarai harga', 100).map((row) => {
    if (!row || typeof row !== 'object') invalid('Senarai harga tidak sah.');
    const price = typeof row.price === 'string' ? row.price.trim() : row.price;
    if (!['string', 'number'].includes(typeof price) || !/^\d+(?:\.\d{1,2})?$/.test(String(price))) invalid('Harga tidak sah.');
    const cents = Math.round(parseFloat(price) * 100);
    if (cents > 10_000_000) invalid('Harga tidak sah.');
    return { item: cleanString(row.item, 'Nama rawatan', 2, 80), priceCents: cents };
  });
  const slotTimes = [...new Set(cleanList(value.slotTimes, 'Slot masa', 24).map((time) => {
    if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim())) invalid('Slot masa mesti HH:MM.');
    return time.trim();
  }))].sort();
  const workDays = [...new Set(cleanList(value.workDays, 'Hari bekerja', 7).map((day) => {
    if (!Number.isInteger(day) || day < 0 || day > 6) invalid('Hari bekerja tidak sah.');
    return day;
  }))].sort();
  return {
    tone: cleanString(value.tone, 'Nada', 0, 120),
    signOff: cleanString(value.signOff, 'Penutup', 0, 120),
    neverSay: cleanString(value.neverSay, 'Jangan sebut', 0, 500),
    hours: cleanString(value.hours, 'Waktu operasi', 0, 500),
    bookingRules: cleanString(value.bookingRules, 'Peraturan booking', 0, 2000),
    firstVisitNote: cleanString(value.firstVisitNote, 'Nota lawatan pertama', 0, 1000),
    firstVisitStoryUrl: cleanUrl(value.firstVisitStoryUrl),
    escalateKeywords: cleanList(value.escalateKeywords, 'Kata kunci rujuk doktor', 30).map((word) => cleanString(word, 'Kata kunci', 2, 40).toLowerCase()),
    examples: cleanList(value.examples, 'Contoh mesej', 3).map((text) => cleanString(text, 'Contoh mesej', 0, 1000)).filter(Boolean),
    prices,
    slotTimes,
    workDays,
  };
};

const cleanUrl = (value) => {
  const text = cleanString(value, 'Pautan cerita bergambar', 0, 300);
  if (text && !/^https:\/\/[^\s<>"']+$/.test(text)) invalid('Pautan cerita bergambar mesti https://');
  return text;
};

export const cleanReplyInput = (value = {}) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Input tidak sah.');
  const kind = value.kind || 'reply';
  if (!['reply', 'missed-call'].includes(kind)) invalid('Jenis draf tidak sah.');
  return {
    kind,
    message: cleanString(value.message, 'Mesej pesakit', kind === 'reply' ? 2 : 0, 2000),
    patientName: cleanString(value.patientName, 'Nama', 0, 120),
    phone: cleanString(value.phone, 'Telefon', kind === 'missed-call' ? 7 : 0, 30),
  };
};

const transitions = { draft: ['approved', 'rejected'], approved: ['sent', 'rejected'], sent: [], rejected: [] };
export const cleanDraftUpdate = (draft, value = {}) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Kemaskini draf tidak sah.');
  const update = {};
  if (value.body != null) {
    if (draft.status !== 'draft') invalid('Draf yang sudah diluluskan tidak boleh diubah.');
    update.body = cleanString(value.body, 'Isi draf', 2, 2000);
  }
  if (value.status != null) {
    if (!transitions[draft.status]?.includes(value.status)) invalid('Status draf tidak sah.');
    update.status = value.status;
  }
  if (!Object.keys(update).length) invalid('Tiada perubahan.');
  return update;
};

// Telefon Malaysia → digit antarabangsa (0123456789 → 60123456789)
export const normalizePhone = (phone = '') => {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('60')) return digits;
  if (digits.startsWith('0')) return `6${digits}`;
  return digits;
};
export const waLink = (phone, text) => `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(text)}`;

const myParts = (date) => {
  const local = new Date(date.getTime() + myOffsetMs);
  return { year: local.getUTCFullYear(), month: local.getUTCMonth(), day: local.getUTCDate(), weekday: local.getUTCDay() };
};
const myDate = ({ year, month, day }, time) => {
  const [hours, minutes] = time.split(':').map((part) => parseInt(part) || 0);
  return new Date(Date.UTC(year, month, day, hours, minutes) - myOffsetMs);
};
export const formatSlot = (date) => new Date(date.getTime() + myOffsetMs).toLocaleString('ms-MY', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true });

// Cari pilihan slot kosong. size > 1 = adik-beradik, slot berturut pada hari sama.
export const freeSlots = (appointments, context, now = new Date(), size = 1, count = 3) => {
  const slotTimes = context.slotTimes || [];
  const workDays = context.workDays || [];
  if (!slotTimes.length || !workDays.length) return [];
  const taken = appointments
    .filter((row) => ['requested', 'confirmed'].includes(row.status))
    .map((row) => Math.floor(new Date(row.startsAt).getTime() / 60000));
  const options = [];
  for (let offset = 1; offset <= 21 && options.length < count; offset += 1) {
    const day = myParts(new Date(now.getTime() + offset * dayMs));
    if (!workDays.includes(day.weekday)) continue;
    const slots = slotTimes.map((time) => myDate(day, time)).filter((date) => !taken.includes(Math.floor(date.getTime() / 60000)));
    for (let index = 0; index + size <= slots.length && options.length < count; index += 1) {
      const run = slots.slice(index, index + size);
      const consecutive = run.every((date, position) => position === 0 || slotTimes.indexOf(formatTime(date)) === slotTimes.indexOf(formatTime(run[position - 1])) + 1);
      if (!consecutive) continue;
      options.push(run);
      break;
    }
  }
  return options;
};
const formatTime = (date) => {
  const local = new Date(date.getTime() + myOffsetMs);
  return `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`;
};
const slotLines = (options) => options.map((run, index) => `${index + 1}) ${run.map(formatSlot).join(' → ')}`).join('\n');

const ageOn = (dateOfBirth, now) => {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  return Math.floor((now - birth) / (365.25 * dayMs));
};
const samePerson = (patient, appointment) => normalizePhone(patient.phone) === normalizePhone(appointment.patientPhone)
  && patient.name.trim().toLowerCase() === appointment.patientName.trim().toLowerCase();
const signOff = (context, clinicName) => context.signOff || `Terima kasih.\n${clinicName}`;
const ringgit = (cents) => `RM${(cents / 100).toFixed(2)}`;

export const escalationFlags = (text, context = {}) => {
  const lower = String(text || '').toLowerCase();
  return [...defaultEscalate, ...(context.escalateKeywords || [])]
    .filter((word, index, list) => list.indexOf(word) === index && lower.includes(word))
    .map((word) => `Rujuk doktor: mesej sebut "${word}"`);
};

// Recall 6 bulan: satu draf untuk satu keluarga (nombor telefon sama), slot adik-beradik berturut.
export const buildRecallDrafts = ({ patients, appointments, context, clinicName, now = new Date() }) => {
  const families = [];
  let skipped = 0;
  patients.forEach((patient) => {
    const visits = appointments.filter((row) => samePerson(patient, row));
    const completed = visits.filter((row) => row.status === 'completed').map((row) => new Date(row.startsAt).getTime());
    const upcoming = visits.some((row) => ['requested', 'confirmed'].includes(row.status) && new Date(row.startsAt) > now);
    if (!completed.length || upcoming) { skipped += 1; return; }
    const lastVisit = Math.max(...completed);
    if (now.getTime() - lastVisit < sixMonthsMs) { skipped += 1; return; }
    const phone = normalizePhone(patient.phone);
    const family = families.find((row) => row.phone === phone);
    const member = { name: patient.name, lastVisit: new Date(lastVisit), age: ageOn(patient.dateOfBirth, now) };
    if (family) family.members.push(member);
    else families.push({ phone, rawPhone: patient.phone, members: [member] });
  });
  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const drafts = families.map((family) => {
    const names = family.members.map((member) => member.name);
    const kids = family.members.filter((member) => member.age != null && member.age < 18);
    const options = freeSlots(appointments, context, now, family.members.length);
    const flags = [];
    if (!options.length) flags.push('Tiada slot kosong dijumpai: staf tetapkan masa sendiri.');
    const who = kids.length === family.members.length ? `anak ${names.join(', ')}` : names.join(', ');
    const body = [
      'Assalamualaikum / Salam sejahtera,',
      `Sudah lebih 6 bulan sejak pemeriksaan gigi terakhir ${who} di ${clinicName}. Pemeriksaan berkala membantu kesan masalah awal.`,
      options.length ? `Slot yang masih kosong${family.members.length > 1 ? ' (berturut untuk adik-beradik)' : ''}:\n${slotLines(options)}` : 'Boleh maklumkan hari dan masa yang sesuai? Staf kami akan sahkan slot.',
      'Balas nombor pilihan untuk kami sahkan.',
      signOff(context, clinicName),
    ].join('\n\n');
    return {
      kind: 'recall',
      sourceKey: `recall:${family.phone}:${month}`,
      patientName: names.join(', '),
      phone: family.rawPhone,
      summary: `Recall 6 bulan untuk ${names.length} orang (${names.join(', ')}). Staf: semak slot dan hantar.`,
      flags,
      body,
    };
  });
  return { drafts, skipped };
};

// Lawatan pertama: temujanji 7 hari akan datang untuk pesakit yang belum pernah selesai rawatan.
export const buildFirstVisitDrafts = ({ patients, appointments, context, clinicName, now = new Date() }) => {
  let skipped = 0;
  const horizon = now.getTime() + 7 * dayMs;
  const drafts = appointments
    .filter((row) => ['requested', 'confirmed'].includes(row.status) && new Date(row.startsAt) > now && new Date(row.startsAt).getTime() <= horizon)
    .filter((row) => {
      const returning = appointments.some((other) => other.status === 'completed' && normalizePhone(other.patientPhone) === normalizePhone(row.patientPhone) && other.patientName.trim().toLowerCase() === row.patientName.trim().toLowerCase());
      if (returning) skipped += 1;
      return !returning;
    })
    .map((row) => {
      const patient = patients.find((item) => samePerson(item, row));
      const age = ageOn(patient?.dateOfBirth, now);
      const child = age != null && age < 12;
      const flags = [];
      if (child && !context.firstVisitStoryUrl) flags.push('Pesakit kanak-kanak: tiada pautan cerita bergambar dalam konteks.');
      if (row.status === 'requested') flags.push('Temujanji belum disahkan: sahkan dahulu sebelum hantar.');
      const body = [
        `Salam ${row.patientName},`,
        `Terima kasih kerana memilih ${clinicName}. Temujanji anda: ${formatSlot(new Date(row.startsAt))}.`,
        context.firstVisitNote || 'Sila bawa kad pengenalan / MyKid dan senarai ubat yang sedang diambil. Datang 10 minit awal untuk pendaftaran.',
        child && context.firstVisitStoryUrl ? `Untuk adik: tengok cerita bergambar ini dulu supaya tahu apa yang akan berlaku, tak perlu takut 😊\n${context.firstVisitStoryUrl}` : '',
        signOff(context, clinicName),
      ].filter(Boolean).join('\n\n');
      return {
        kind: 'first-visit',
        sourceKey: `first-visit:${row._id}`,
        patientName: row.patientName,
        phone: row.patientPhone,
        summary: `Pek lawatan pertama untuk ${row.patientName}${child ? ' (kanak-kanak)' : ''}. Staf: semak dan hantar.`,
        flags,
        body,
      };
    });
  return { drafts, skipped };
};

export const matchPrices = (message, prices = []) => {
  const lower = message.toLowerCase();
  return prices.filter((row) => row.item.toLowerCase().split(/\s+/).filter((word) => word.length > 3).some((word) => lower.includes(word)));
};

// Draf balas WhatsApp / panggilan tak berjawab. Hanya harga dari senarai klinik.
export const buildReplyDraft = ({ input, appointments, context, clinicName, now = new Date() }) => {
  const options = freeSlots(appointments, context, now, 1);
  const prices = input.kind === 'reply' ? matchPrices(input.message, context.prices) : [];
  const flags = escalationFlags(input.message, context);
  if (input.kind === 'reply' && /harga|caj|berapa|price|cost|rm\s?\d/i.test(input.message) && !prices.length) flags.push('Pesakit tanya harga yang tiada dalam senarai: staf sahkan harga.');
  if (!options.length) flags.push('Tiada slot kosong dijumpai: staf tetapkan masa sendiri.');
  const greeting = input.patientName ? `Salam ${input.patientName},` : 'Salam,';
  const body = [
    greeting,
    input.kind === 'missed-call' ? `Maaf, kami terlepas panggilan anda ke ${clinicName} tadi. Ada apa-apa yang boleh kami bantu?` : `Terima kasih kerana menghubungi ${clinicName}.`,
    prices.length ? `Harga:\n${prices.map((row) => `• ${row.item}: ${ringgit(row.priceCents)}`).join('\n')}\n(Harga akhir bergantung pada pemeriksaan doktor.)` : '',
    context.hours ? `Waktu operasi: ${context.hours}` : '',
    options.length ? `Slot terdekat yang kosong:\n${slotLines(options)}\nBalas nombor pilihan untuk kami sahkan.` : '',
    signOff(context, clinicName),
  ].filter(Boolean).join('\n\n');
  return {
    kind: input.kind,
    patientName: input.patientName,
    phone: input.phone,
    summary: `${input.kind === 'missed-call' ? 'Susulan panggilan tak berjawab' : 'Balas pertanyaan WhatsApp'}${flags.length ? ` · ${flags.length} perkara perlu manusia` : ''}.`,
    flags,
    body,
    facts: { prices, slots: options.map((run) => run.map(formatSlot).join(' → ')) },
  };
};

// Prompt untuk LLM pilihan. Tiada rekod pesakit dihantar, hanya mesej + konteks klinik.
export const buildLlmMessages = ({ input, draft, context, clinicName }) => [
  {
    role: 'system',
    content: [
      `Anda pembantu kaunter ${clinicName}. Tulis SATU draf balasan WhatsApp dalam Bahasa Melayu Malaysia (bukan Indonesia).`,
      'Guna fakta dalam FAKTA sahaja. Jangan reka harga, tarikh, diagnosis atau janji. Jika tidak pasti, kata staf akan sahkan.',
      'Jangan beri nasihat klinikal. Ringkas, mesra, ayat pendek.',
      context.tone ? `Nada: ${context.tone}.` : '',
      context.neverSay ? `Jangan sebut: ${context.neverSay}.` : '',
      context.examples.length ? `Contoh gaya klinik:\n${context.examples.map((text, index) => `[${index + 1}] ${text}`).join('\n')}` : '',
      'Format WhatsApp: tiada markdown (jangan guna ** atau #). Guna *teks* untuk tebal jika perlu.',
      'Balas dengan teks mesej sahaja.',
    ].filter(Boolean).join('\n'),
  },
  {
    role: 'user',
    content: `MESEJ PESAKIT:\n${input.message || '(panggilan tak berjawab)'}\n\nFAKTA:\n${draft.body}\n\nPeraturan booking: ${context.bookingRules || '-'}`,
  },
];

// Semak output LLM: semua RM mesti wujud dalam senarai harga klinik.
export const unknownAmounts = (text, prices = []) => {
  const allowed = prices.map((row) => row.priceCents);
  return (String(text).match(/RM\s?\d+(?:[.,]\d{1,2})?/gi) || [])
    .filter((amount) => !allowed.includes(Math.round(parseFloat(amount.replace(/RM\s?/i, '').replace(',', '.')) * 100)));
};
