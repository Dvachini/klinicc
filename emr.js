const toothStatuses = new Set(['sound', 'caries', 'restored', 'missing', 'extracted', 'crown', 'root-canal', 'denture']);
const paymentMethods = new Set(['cash', 'card', 'bank_transfer', 'online', 'other']);
const adultTeeth = Array.from({ length: 32 }, (_, index) => {
  const quadrant = Math.floor(index / 8) + 1;
  return `${quadrant}${(index % 8) + 1}`;
});
const primaryTeeth = [51, 52, 53, 54, 55, 61, 62, 63, 64, 65, 71, 72, 73, 74, 75, 81, 82, 83, 84, 85].map(String);
const toothNumbers = new Set([...adultTeeth, ...primaryTeeth]);
const surfaces = new Set(['M', 'D', 'B', 'L', 'O', 'I']);

const invalid = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const cleanObject = (value, name) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(`${name} tidak sah.`);
  return value;
};
const cleanString = (value, name, min, max) => {
  if (typeof value !== 'string') invalid(`${name} tidak sah.`);
  const text = value.trim();
  if (text.length < min || text.length > max) invalid(`${name} mesti ${min}–${max} aksara.`);
  return text;
};
const cleanOptional = (value, name, max) => {
  if (value == null || value === '') return '';
  return cleanString(value, name, 0, max);
};
const cleanDate = (value, name) => {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') invalid(`${name} tidak sah.`);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) invalid(`${name} tidak sah.`);
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date > new Date()) invalid(`${name} tidak sah.`);
  return date;
};

export const cleanPatient = (value = {}) => {
  const input = cleanObject(value, 'Pesakit');
  return {
    name: cleanString(input.name, 'Nama pesakit', 2, 120),
    phone: cleanString(input.phone, 'Telefon', 7, 30),
    email: cleanOptional(input.email, 'E-mel', 160),
    idNumber: cleanOptional(input.idNumber, 'No. IC / passport', 40),
    dateOfBirth: cleanDate(input.dateOfBirth, 'Tarikh lahir'),
    address: cleanOptional(input.address, 'Alamat', 500),
    allergies: cleanOptional(input.allergies, 'Alergi', 500),
    medicalAlerts: cleanOptional(input.medicalAlerts, 'Amaran perubatan', 500),
  };
};

export const cleanDentalChart = (input) => {
  if (!Array.isArray(input) || input.length > 52) invalid('Carta gigi tidak sah.');
  const seen = new Set();
  return input.map((value) => {
    const item = cleanObject(value, 'Carta gigi');
    const tooth = cleanString(item.tooth, 'Nombor gigi', 2, 2);
    if (!toothNumbers.has(tooth)) invalid('Nombor gigi tidak sah.');
    if (seen.has(tooth)) invalid('Nombor gigi berulang.');
    seen.add(tooth);
    const status = cleanString(item.status, 'Status gigi', 2, 20);
    if (!toothStatuses.has(status)) invalid('Status gigi tidak sah.');
    if (item.surfaces != null && !Array.isArray(item.surfaces)) invalid('Permukaan gigi tidak sah.');
    const selectedSurfaces = [...new Set((item.surfaces || []).map((surface) => {
      if (typeof surface !== 'string') invalid('Permukaan gigi tidak sah.');
      return surface.trim();
    }))];
    if (selectedSurfaces.some((surface) => !surfaces.has(surface))) invalid('Permukaan gigi tidak sah.');
    return { tooth, status, surfaces: selectedSurfaces, note: cleanOptional(item.note, 'Nota gigi', 300) };
  });
};

export const cleanClinicalNote = (value = {}) => {
  const input = cleanObject(value, 'Nota klinikal');
  return {
    subjective: cleanOptional(input.subjective, 'Subjektif', 4000),
    objective: cleanOptional(input.objective, 'Objektif', 4000),
    assessment: cleanString(input.assessment, 'Penilaian', 2, 4000),
    plan: cleanString(input.plan, 'Pelan rawatan', 2, 4000),
  };
};

const paymentDescriptions = new Set(['Consultation', 'Deposit', 'Treatment', 'Refund', 'Other']);
const safeReference = /^(?=.{4,120}$)[A-Za-z0-9][A-Za-z0-9._-]*$/;

export const cleanPayment = (value = {}) => {
  const input = cleanObject(value, 'Bayaran');
  if (!['string', 'number'].includes(typeof input.amount) || typeof input.amount === 'string' && !/^\d+(?:\.\d{1,2})?$/.test(input.amount.trim())) invalid('Amaun bayaran tidak sah.');
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000 || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) invalid('Amaun bayaran tidak sah.');
  const method = cleanString(input.method, 'Kaedah bayaran', 2, 20);
  if (!paymentMethods.has(method)) invalid('Kaedah bayaran tidak sah.');
  const description = cleanString(input.description || 'Other', 'Keterangan', 2, 20);
  if (!paymentDescriptions.has(description)) invalid('Keterangan bayaran tidak sah.');
  const reference = cleanOptional(input.reference, 'Rujukan', 120);
  if (reference && (!safeReference.test(reference) || /^\d+$/.test(reference))) invalid('Rujukan bayaran tidak sah.');
  return { amountCents: Math.round(amount * 100), method, description, reference };
};
