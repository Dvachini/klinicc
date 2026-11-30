import { useEffect, useRef, useState } from 'react';

import { api } from './api';

const days = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const kindLabels = { reply: 'Balas WhatsApp', 'missed-call': 'Panggilan tak berjawab', recall: 'Recall 6 bulan', 'first-visit': 'Lawatan pertama' };
const statusLabels = { draft: 'Menunggu semakan', approved: 'Diluluskan', sent: 'Dihantar', rejected: 'Ditolak' };
const emptyForm = { tone: '', signOff: '', neverSay: '', hours: '', bookingRules: '', firstVisitNote: '', firstVisitStoryUrl: '', escalateKeywords: '', prices: '', slotTimes: '', workDays: [], examples: ['', '', ''] };

// Konteks API → borang (teks satu baris satu item)
const toForm = (context) => ({
  ...emptyForm,
  ...context,
  escalateKeywords: (context.escalateKeywords || []).join(', '),
  prices: (context.prices || []).map((row) => `${row.item} = ${(row.priceCents / 100).toFixed(2)}`).join('\n'),
  slotTimes: (context.slotTimes || []).join(', '),
  workDays: context.workDays || [],
  examples: [0, 1, 2].map((index) => context.examples?.[index] || ''),
});

export default function OpsPage({ user }) {
  const [clinics, setClinics] = useState([]);
  const [clinicId, setClinicId] = useState('');
  const [tab, setTab] = useState('drafts');
  const [filter, setFilter] = useState('draft');
  const [drafts, setDrafts] = useState([]);
  const [runs, setRuns] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [reply, setReply] = useState({ kind: 'reply', message: '', patientName: '', phone: '' });
  const [edits, setEdits] = useState({});
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const clinicRef = useRef('');

  const clinic = clinics.find((row) => row._id === clinicId);
  const isManager = ['owner', 'admin'].includes(clinic?.role);

  useEffect(() => {
    api('/api/clinics').then(({ clinics: rows }) => {
      clinicRef.current = rows[0]?._id || '';
      setClinics(rows);
      setClinicId(rows[0]?._id || '');
    }).catch((error) => setStatus(error.message));
  }, []);

  const loadDrafts = (targetClinic = clinicRef.current, targetFilter = filter) => api(`/api/clinics/${targetClinic}/ops/drafts?status=${targetFilter}`)
    .then(({ drafts: rows }) => { if (targetClinic === clinicRef.current) { setDrafts(rows); setEdits({}); } });

  useEffect(() => {
    if (!clinicId) return undefined;
    let current = true;
    Promise.all([
      api(`/api/clinics/${clinicId}/ops/drafts?status=${filter}`),
      api(`/api/clinics/${clinicId}/ops/runs`),
      api(`/api/clinics/${clinicId}/ops/context`),
    ]).then(([draftData, runData, contextData]) => {
      if (!current) return;
      setDrafts(draftData.drafts); setRuns(runData.runs); setForm(toForm(contextData.context)); setEdits({});
    }).catch((error) => { if (current) setStatus(error.message); });
    return () => { current = false; };
  }, [clinicId, filter]);

  const changeClinic = (id) => {
    clinicRef.current = id;
    setClinicId(id); setDrafts([]); setRuns([]); setForm(emptyForm); setStatus('');
  };

  const refreshRuns = () => api(`/api/clinics/${clinicRef.current}/ops/runs`).then(({ runs: rows }) => setRuns(rows));

  const runSkill = async (skill) => {
    setLoading(true); setStatus('');
    try {
      const { run } = await api(`/api/clinics/${clinicRef.current}/ops/runs/${skill}`, { method: 'POST' }, user.csrfToken);
      setStatus(`${kindLabels[skill]}: ${run.handled} draf baharu, ${run.flagged} perlu perhatian, ${run.skipped} dilangkau.`);
      setFilter('draft'); setTab('drafts');
      await Promise.all([loadDrafts(clinicRef.current, 'draft'), refreshRuns()]);
    } catch (error) { setStatus(error.message); } finally { setLoading(false); }
  };

  const submitReply = async (event) => {
    event.preventDefault(); setLoading(true); setStatus('');
    try {
      const { draft } = await api(`/api/clinics/${clinicRef.current}/ops/drafts/reply`, { method: 'POST', body: JSON.stringify(reply) }, user.csrfToken);
      setReply({ kind: reply.kind, message: '', patientName: '', phone: '' });
      setStatus(`Draf ${kindLabels[draft.kind].toLowerCase()} sedia untuk disemak.`);
      setFilter('draft'); setTab('drafts');
      await Promise.all([loadDrafts(clinicRef.current, 'draft'), refreshRuns()]);
    } catch (error) { setStatus(error.message); } finally { setLoading(false); }
  };

  const updateDraft = async (draft, nextStatus) => {
    setLoading(true); setStatus('');
    try {
      const body = edits[draft._id];
      await api(`/api/clinics/${clinicRef.current}/ops/drafts/${draft._id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus, ...(body != null && body !== draft.body ? { body } : {}) }) }, user.csrfToken);
      setStatus(`Draf ${statusLabels[nextStatus].toLowerCase()}.`);
      await loadDrafts();
    } catch (error) { setStatus(error.message); } finally { setLoading(false); }
  };

  const saveContext = async (event) => {
    event.preventDefault(); setLoading(true); setStatus('');
    try {
      const payload = {
        ...form,
        escalateKeywords: form.escalateKeywords.split(',').map((word) => word.trim()).filter(Boolean),
        slotTimes: form.slotTimes.split(',').map((time) => time.trim()).filter(Boolean),
        examples: form.examples.filter((text) => text.trim()),
        prices: form.prices.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
          const [item, price] = line.split('=').map((part) => (part || '').trim());
          return { item, price: (price || '').replace(/^RM\s*/i, '') };
        }),
      };
      const { context } = await api(`/api/clinics/${clinicRef.current}/ops/context`, { method: 'PUT', body: JSON.stringify(payload) }, user.csrfToken);
      setForm(toForm(context));
      setStatus('Konteks klinik disimpan. Semua skill akan guna fakta ini.');
    } catch (error) { setStatus(error.message); } finally { setLoading(false); }
  };

  return <main className='min-h-screen bg-[#f4f1e9] text-[#17352d]'>
    <header className='flex min-h-16 items-center justify-between gap-3 border-b border-[#17352d]/15 px-5 py-3 md:px-8'><a className='font-serif text-xl font-bold' href='/dashboard'>← KLINI.CC</a><strong>{user.name}</strong></header>
    <div className='mx-auto max-w-7xl px-5 py-8 md:px-8'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <div><p className='text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>AI Ops</p><h1 className='mt-3 font-serif text-5xl tracking-[-.04em]'>Pembantu kaunter</h1><p className='mt-3 max-w-2xl text-[#56716b]'>AI sediakan draf, staf kaunter semak dan luluskan. Tiada mesej dihantar tanpa manusia. <span className='italic'>AI drafts, staff approves.</span></p></div>
        <label className='w-full max-w-sm'><span className='mb-2 block text-sm font-bold'>Klinik aktif</span><select className='field' value={clinicId} onChange={(event) => changeClinic(event.target.value)}><option value=''>Pilih klinik</option>{clinics.map((row) => <option key={row._id} value={row._id}>{row.name} · {row.role}</option>)}</select></label>
      </div>
      <p className='mt-5 min-h-6 text-[#b33f25]' role='status'>{status}</p>
      {!clinicId ? <p className='rounded-3xl bg-white p-6'>Cipta atau sertai klinik dahulu.</p> : <>
        <nav aria-label='AI Ops' className='mt-2 flex flex-wrap gap-2'>
          {[['drafts', 'Draf / Drafts'], ['generate', 'Jana / Generate'], ['context', 'Konteks / Context'], ['runs', 'Log']].map(([key, label]) => <button className={`rounded-full px-5 py-2.5 text-sm font-bold ${tab === key ? 'bg-[#17352d] text-white' : 'border border-[#17352d]/20 bg-white'}`} key={key} type='button' onClick={() => setTab(key)}>{label}</button>)}
        </nav>

        {tab === 'drafts' && <section className='mt-6'>
          <div className='flex flex-wrap gap-2'>{Object.entries(statusLabels).map(([key, label]) => <button className={`rounded-xl px-4 py-2 text-sm ${filter === key ? 'bg-[#d05a3a] font-bold text-white' : 'bg-white'}`} key={key} type='button' onClick={() => setFilter(key)}>{label}</button>)}</div>
          {!drafts.length && <p className='mt-6 rounded-3xl bg-white p-6 text-[#56716b]'>Tiada draf dalam senarai ini. Pergi ke tab Jana untuk mula.</p>}
          <div className='mt-6 grid gap-5 lg:grid-cols-2'>{drafts.map((draft) => <article className='flex flex-col rounded-3xl bg-white p-6' key={draft._id}>
            <div className='flex flex-wrap items-center justify-between gap-2'><span className='rounded-full bg-[#e8eee9] px-3 py-1 text-xs font-bold'>{kindLabels[draft.kind]}{draft.generatedBy === 'llm' ? ' · AI' : ''}</span><span className='text-xs text-[#56716b]'>{new Date(draft.createdAt).toLocaleString('ms-MY')}</span></div>
            <h2 className='mt-4 font-serif text-2xl'>{draft.patientName || 'Pesakit'}{draft.phone && <span className='ml-2 font-sans text-sm text-[#56716b]'>{draft.phone}</span>}</h2>
            <p className='mt-2 text-sm text-[#56716b]'>{draft.summary}</p>
            {draft.flags.length > 0 && <ul className='mt-3 grid gap-1 rounded-xl bg-[#fff4ef] p-3 text-sm text-[#8a321f]'>{draft.flags.map((flag) => <li key={flag}>⚠ {flag}</li>)}</ul>}
            {draft.status === 'draft'
              ? <textarea aria-label='Isi draf' className='field mt-4 text-sm' maxLength='2000' rows={18} value={edits[draft._id] ?? draft.body} onChange={(event) => setEdits({ ...edits, [draft._id]: event.target.value })} />
              : <p className='mt-4 whitespace-pre-wrap rounded-xl bg-[#f4f1e9] p-4 text-sm'>{draft.body}</p>}
            <div className='mt-auto flex flex-wrap gap-2 pt-5'>
              {draft.status === 'draft' && <>
                <button className='rounded-xl bg-[#17352d] px-5 py-3 font-bold text-white disabled:opacity-50' disabled={loading} type='button' onClick={() => updateDraft(draft, 'approved')}>Luluskan</button>
                <button className='rounded-xl border border-[#17352d]/20 px-5 py-3 font-bold disabled:opacity-50' disabled={loading} type='button' onClick={() => updateDraft(draft, 'rejected')}>Tolak</button>
              </>}
              {draft.status === 'approved' && <>
                {draft.waUrl && <a className='rounded-xl bg-[#1f8f4e] px-5 py-3 font-bold text-white' href={draft.waUrl} rel='noopener noreferrer' target='_blank'>Buka WhatsApp</a>}
                <button className='rounded-xl bg-[#17352d] px-5 py-3 font-bold text-white disabled:opacity-50' disabled={loading} type='button' onClick={() => updateDraft(draft, 'sent')}>Tanda dihantar</button>
                <button className='rounded-xl border border-[#17352d]/20 px-5 py-3 font-bold disabled:opacity-50' disabled={loading} type='button' onClick={() => updateDraft(draft, 'rejected')}>Batal</button>
              </>}
            </div>
          </article>)}</div>
        </section>}

        {tab === 'generate' && <div className='mt-6 grid gap-6 lg:grid-cols-[1fr_360px]'>
          <section className='rounded-3xl bg-white p-6'>
            <h2 className='font-serif text-3xl'>Balas pesakit</h2>
            <p className='mt-2 text-sm text-[#56716b]'>Tampal mesej WhatsApp, atau rekod panggilan tak berjawab. Jangan tampal IC, diagnosis, atau maklumat kad.</p>
            <form className='mt-5 grid gap-3' onSubmit={submitReply}>
              <div className='flex flex-wrap gap-2'>{['reply', 'missed-call'].map((kind) => <button className={`rounded-xl px-4 py-2 text-sm ${reply.kind === kind ? 'bg-[#d05a3a] font-bold text-white' : 'bg-[#f4f1e9]'}`} key={kind} type='button' onClick={() => setReply({ ...reply, kind })}>{kindLabels[kind]}</button>)}</div>
              <div className='grid gap-3 sm:grid-cols-2'>
                <label className='block'><span className='mb-2 block text-sm font-bold'>Nama (pilihan)</span><input className='field' maxLength='120' value={reply.patientName} onChange={(event) => setReply({ ...reply, patientName: event.target.value })} /></label>
                <label className='block'><span className='mb-2 block text-sm font-bold'>Telefon{reply.kind === 'missed-call' ? '' : ' (pilihan)'}</span><input className='field' maxLength='30' required={reply.kind === 'missed-call'} type='tel' value={reply.phone} onChange={(event) => setReply({ ...reply, phone: event.target.value })} /></label>
              </div>
              {reply.kind === 'reply' && <label className='block'><span className='mb-2 block text-sm font-bold'>Mesej pesakit</span><textarea className='field' maxLength='2000' required rows={6} value={reply.message} onChange={(event) => setReply({ ...reply, message: event.target.value })} /></label>}
              <button className='min-h-12 rounded-xl bg-[#17352d] px-5 font-bold text-white disabled:opacity-50' disabled={loading} type='submit'>Sediakan draf</button>
            </form>
          </section>
          <aside className='grid content-start gap-5'>
            {[['recall', 'Cari pesakit yang sudah lebih 6 bulan sejak rawatan selesai. Adik-beradik digabung dalam satu mesej dengan slot berturut.'], ['first-visit', 'Pesakit baharu dalam 7 hari akan datang: apa perlu dibawa, dan cerita bergambar untuk kanak-kanak.']].map(([skill, text]) => <section className='rounded-3xl bg-white p-6' key={skill}>
              <h2 className='font-serif text-2xl'>{kindLabels[skill]}</h2>
              <p className='mt-2 text-sm text-[#56716b]'>{text}</p>
              <button className='mt-5 w-full rounded-xl bg-[#d05a3a] px-5 py-3 font-bold text-white disabled:opacity-50' disabled={loading} type='button' onClick={() => runSkill(skill)}>Jalankan</button>
            </section>)}
          </aside>
        </div>}

        {tab === 'context' && <form className='mt-6 grid gap-6 rounded-3xl bg-white p-6 lg:grid-cols-2' onSubmit={saveContext}>
          <div className='lg:col-span-2'><h2 className='font-serif text-3xl'>Konteks klinik</h2><p className='mt-2 text-sm text-[#56716b]'>Fakta yang AI dibenarkan guna. Jika tiada di sini, draf akan minta staf sahkan. {!isManager && <strong>Hanya owner/admin boleh ubah.</strong>}</p></div>
          <fieldset className='grid content-start gap-3' disabled={!isManager}>
            <label className='block'><span className='mb-2 block text-sm font-bold'>Penutup mesej</span><textarea className='field' maxLength='120' placeholder={'Terima kasih 😊\nKlinik ...'} rows={2} value={form.signOff} onChange={(event) => setForm({ ...form, signOff: event.target.value })} /></label>
            {[['tone', 'Nada (3 perkataan)', 'mesra, ringkas, jelas'], ['neverSay', 'Jangan sebut', 'murah, dijamin, tanpa sakit'], ['hours', 'Waktu operasi', 'Isn–Sab 9am–5pm, Ahad tutup'], ['firstVisitStoryUrl', 'Pautan cerita bergambar (https)', 'https://...']].map(([key, label, placeholder]) => <label className='block' key={key}><span className='mb-2 block text-sm font-bold'>{label}</span><input className='field' placeholder={placeholder} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /></label>)}
            <label className='block'><span className='mb-2 block text-sm font-bold'>Slot temujanji (HH:MM, koma)</span><input className='field' placeholder='09:00, 10:00, 11:00, 14:00, 15:00' value={form.slotTimes} onChange={(event) => setForm({ ...form, slotTimes: event.target.value })} /></label>
            <div><span className='mb-2 block text-sm font-bold'>Hari bekerja</span><div className='flex flex-wrap gap-2'>{days.map((day, index) => <label className='flex items-center gap-2 rounded-xl bg-[#f4f1e9] px-3 py-2 text-sm' key={day}><input checked={form.workDays.includes(index)} type='checkbox' onChange={(event) => setForm({ ...form, workDays: event.target.checked ? [...form.workDays, index] : form.workDays.filter((value) => value !== index) })} />{day}</label>)}</div></div>
            <label className='block'><span className='mb-2 block text-sm font-bold'>Kata kunci rujuk doktor (koma)</span><input className='field' placeholder='gusi berdarah, ubat, mengandung' value={form.escalateKeywords} onChange={(event) => setForm({ ...form, escalateKeywords: event.target.value })} /></label>
          </fieldset>
          <fieldset className='grid content-start gap-3' disabled={!isManager}>
            <label className='block'><span className='mb-2 block text-sm font-bold'>Senarai harga (satu baris: Rawatan = harga)</span><textarea className='field font-mono text-sm' rows={6} placeholder={'Scaling = 80\nTampalan gigi = 120'} value={form.prices} onChange={(event) => setForm({ ...form, prices: event.target.value })} /></label>
            <label className='block'><span className='mb-2 block text-sm font-bold'>Peraturan booking</span><textarea className='field' maxLength='2000' placeholder='Cth: adik-beradik dibook berturut, kanak-kanak bawah 12 tahun selepas 2 petang' rows={4} value={form.bookingRules} onChange={(event) => setForm({ ...form, bookingRules: event.target.value })} /></label>
            <label className='block'><span className='mb-2 block text-sm font-bold'>Nota lawatan pertama</span><textarea className='field' maxLength='1000' placeholder='Cth: bawa MyKid, datang 10 minit awal, makan dahulu' rows={4} value={form.firstVisitNote} onChange={(event) => setForm({ ...form, firstVisitNote: event.target.value })} /></label>
          </fieldset>
          <fieldset className='grid gap-3 lg:col-span-2' disabled={!isManager}>
            <span className='text-sm font-bold'>3 mesej sebenar staf yang terbaik (AI tiru gaya, bukan isi)</span>
            <div className='grid gap-3 md:grid-cols-3'>{form.examples.map((text, index) => <textarea aria-label={`Contoh ${index + 1}`} className='field text-sm' key={index} maxLength='1000' placeholder={`Contoh ${index + 1}: tampal mesej WhatsApp sebenar`} rows={6} value={text} onChange={(event) => setForm({ ...form, examples: form.examples.map((value, position) => position === index ? event.target.value : value) })} />)}</div>
            {isManager && <button className='min-h-12 w-fit rounded-xl bg-[#17352d] px-6 font-bold text-white disabled:opacity-50' disabled={loading} type='submit'>Simpan konteks</button>}
          </fieldset>
        </form>}

        {tab === 'runs' && <section className='mt-6 rounded-3xl bg-white p-6'>
          <h2 className='font-serif text-3xl'>Log run</h2>
          {!runs.length && <p className='mt-4 text-[#56716b]'>Belum ada run.</p>}
          <div className='mt-4 grid gap-2'>{runs.map((run) => <div className='flex flex-wrap justify-between gap-3 rounded-xl border border-[#17352d]/10 p-4 text-sm' key={run._id}><strong>{kindLabels[run.skill]}</strong><span>{run.handled} draf · {run.flagged} perlu perhatian · {run.skipped} dilangkau</span><span className='text-[#56716b]'>{new Date(run.createdAt).toLocaleString('ms-MY')}</span></div>)}</div>
        </section>}
      </>}
    </div>
  </main>;
}
