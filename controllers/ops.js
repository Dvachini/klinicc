import { buildFirstVisitDrafts, buildLlmMessages, buildRecallDrafts, buildReplyDraft, cleanDraftUpdate, cleanOpsContext, cleanReplyInput, unknownAmounts, waLink } from '../ops.js';
import Appointment from '../models/Appointment.js';
import Clinic from '../models/Clinic.js';
import OpsContext from '../models/OpsContext.js';
import OpsDraft from '../models/OpsDraft.js';
import OpsRun from '../models/OpsRun.js';
import Patient from '../models/Patient.js';

const dayMs = 24 * 60 * 60 * 1000;
const emptyContext = cleanOpsContext({});

const loadContext = async (clinicId) => {
  const saved = await OpsContext.findOne({ clinic: clinicId }).lean();
  return saved ? { ...emptyContext, ...saved } : emptyContext;
};
const loadAppointments = (clinicId) => Appointment.find({ clinic: clinicId, startsAt: { $gte: new Date(Date.now() - 730 * dayMs), $lte: new Date(Date.now() + 60 * dayMs) } })
  .select('_id patientName patientPhone startsAt status').lean();
const withLink = (draft) => ({ ...draft, waUrl: draft.phone ? waLink(draft.phone, draft.body) : '' });

const saveDrafts = async (req, drafts) => {
  let duplicates = 0;
  const saved = [];
  for (const draft of drafts) {
    try {
      saved.push(await OpsDraft.create({ ...draft, clinic: req.params.clinicId, createdBy: req.user.id }));
    } catch (error) {
      if (error.code !== 11000) throw error;
      duplicates += 1;
    }
  }
  return { saved, duplicates };
};

const getContext = async (req, res) => res.json({ context: await loadContext(req.params.clinicId) });

const updateContext = async (req, res) => {
  const context = await OpsContext.findOneAndUpdate(
    { clinic: req.params.clinicId },
    { ...cleanOpsContext(req.body), clinic: req.params.clinicId, updatedBy: req.user.id },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  return res.json({ context });
};

const listDrafts = async (req, res) => {
  const status = req.query.status || 'draft';
  if (!['draft', 'approved', 'sent', 'rejected'].includes(status)) return res.status(400).json({ msg: 'Status tidak sah.' });
  const drafts = await OpsDraft.find({ clinic: req.params.clinicId, status }).sort({ createdAt: -1 }).limit(100).lean();
  return res.json({ drafts: drafts.map(withLink) });
};

const updateDraft = async (req, res) => {
  const draft = await OpsDraft.findOne({ _id: req.params.draftId, clinic: req.params.clinicId });
  if (!draft) return res.status(404).json({ msg: 'Draf tidak ditemui.' });
  const update = cleanDraftUpdate(draft, req.body);
  // findOneAndUpdate dengan status lama: elak dua staf approve serentak
  const saved = await OpsDraft.findOneAndUpdate(
    { _id: draft._id, clinic: req.params.clinicId, status: draft.status },
    { ...update, ...(update.status ? { reviewedBy: req.user.id, reviewedAt: new Date() } : {}) },
    { new: true, runValidators: true },
  ).lean();
  if (!saved) return res.status(409).json({ msg: 'Draf sudah dikemaskini oleh staf lain. Muat semula.' });
  return res.json({ draft: withLink(saved) });
};

const runRecall = async (req, res) => {
  const [clinic, context, patients, appointments] = await Promise.all([
    Clinic.findById(req.params.clinicId).select('name').lean(),
    loadContext(req.params.clinicId),
    Patient.find({ clinic: req.params.clinicId }).select('name phone dateOfBirth').limit(5000).lean(),
    loadAppointments(req.params.clinicId),
  ]);
  const { drafts, skipped } = buildRecallDrafts({ patients, appointments, context, clinicName: clinic.name });
  const { saved, duplicates } = await saveDrafts(req, drafts);
  const run = await OpsRun.create({ clinic: req.params.clinicId, skill: 'recall', handled: saved.length, flagged: saved.filter((row) => row.flags.length).length, skipped: skipped + duplicates, createdBy: req.user.id });
  return res.status(201).json({ run, drafts: saved.map((row) => withLink(row.toObject())) });
};

const runFirstVisit = async (req, res) => {
  const [clinic, context, patients, appointments] = await Promise.all([
    Clinic.findById(req.params.clinicId).select('name').lean(),
    loadContext(req.params.clinicId),
    Patient.find({ clinic: req.params.clinicId }).select('name phone dateOfBirth').limit(5000).lean(),
    loadAppointments(req.params.clinicId),
  ]);
  const { drafts, skipped } = buildFirstVisitDrafts({ patients, appointments, context, clinicName: clinic.name });
  const { saved, duplicates } = await saveDrafts(req, drafts);
  const run = await OpsRun.create({ clinic: req.params.clinicId, skill: 'first-visit', handled: saved.length, flagged: saved.filter((row) => row.flags.length).length, skipped: skipped + duplicates, createdBy: req.user.id });
  return res.status(201).json({ run, drafts: saved.map((row) => withLink(row.toObject())) });
};

// LLM pilihan (OpenAI-compatible, cth gateway self-host). Gagal = kekal templat.
const polishWithLlm = async ({ input, draft, context, clinicName }) => {
  const url = process.env.OPS_LLM_URL;
  const model = process.env.OPS_LLM_MODEL;
  if (!url || !model) return draft;
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(process.env.OPS_LLM_KEY ? { Authorization: `Bearer ${process.env.OPS_LLM_KEY}` } : {}) },
      body: JSON.stringify({ model, temperature: 0.3, max_tokens: 1500, messages: buildLlmMessages({ input, draft, context, clinicName }) }),
      signal: AbortSignal.timeout(30_000), // model reasoning (cth MiMo) ambil 7–12 s
    });
    if (!response.ok) throw new Error(`LLM ${response.status}`);
    const data = await response.json();
    const text = String(data.choices?.[0]?.message?.content || '').trim().slice(0, 2000);
    if (text.length < 2) throw new Error('LLM kosong');
    const unknown = unknownAmounts(text, context.prices);
    if (unknown.length) return { ...draft, flags: [...draft.flags, `LLM sebut harga luar senarai (${unknown.join(', ')}): guna templat.`] };
    return { ...draft, body: text, generatedBy: 'llm' };
  } catch (error) {
    console.log(`[ops - polishWithLlm] ${error.message}`);
    return { ...draft, flags: [...draft.flags, 'LLM tidak tersedia: draf guna templat.'] };
  }
};

const createReplyDraft = async (req, res) => {
  const input = cleanReplyInput(req.body);
  const [clinic, context, appointments] = await Promise.all([
    Clinic.findById(req.params.clinicId).select('name').lean(),
    loadContext(req.params.clinicId),
    loadAppointments(req.params.clinicId),
  ]);
  const { facts, ...template } = buildReplyDraft({ input, appointments, context, clinicName: clinic.name });
  const draft = await polishWithLlm({ input, draft: template, context, clinicName: clinic.name });
  const saved = await OpsDraft.create({ ...draft, clinic: req.params.clinicId, createdBy: req.user.id });
  await OpsRun.create({ clinic: req.params.clinicId, skill: input.kind, handled: 1, flagged: draft.flags.length ? 1 : 0, createdBy: req.user.id });
  return res.status(201).json({ draft: withLink(saved.toObject()), facts });
};

const listRuns = async (req, res) => res.json({ runs: await OpsRun.find({ clinic: req.params.clinicId }).sort({ createdAt: -1 }).limit(50).lean() });

export { createReplyDraft, getContext, listDrafts, listRuns, runFirstVisit, runRecall, updateContext, updateDraft };
