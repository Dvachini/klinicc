import { useEffect, useMemo, useRef, useState } from 'react';

import { api } from './api';

const Field = ({ label, ...props }) => <label className='block'><span className='mb-2 block text-sm font-bold'>{label}</span><input className='field' {...props} /></label>;
const TextArea = ({ label, ...props }) => <label className='block'><span className='mb-2 block text-sm font-bold'>{label}</span><textarea className='field min-h-28' {...props} /></label>;
const statuses = ['sound', 'caries', 'restored', 'missing', 'extracted', 'crown', 'root-canal', 'denture'];
const statusLabels = { sound: 'Sihat', caries: 'Karies', restored: 'Restorasi', missing: 'Hilang', extracted: 'Dicabut', crown: 'Crown', 'root-canal': 'Rawatan akar', denture: 'Gigi palsu' };

const emptyPatient = { name: '', phone: '', email: '', idNumber: '', dateOfBirth: '', address: '', allergies: '', medicalAlerts: '' };
const emptyNote = { subjective: '', objective: '', assessment: '', plan: '' };
const emptyPayment = { amount: '', method: 'cash', description: 'Other', reference: '' };

export default function EmrPage({ user }) {
  const [clinics, setClinics] = useState([]);
  const [clinicId, setClinicId] = useState('');
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [patient, setPatient] = useState(null);
  const [chart, setChart] = useState([]);
  const [notes, setNotes] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paidTotal, setPaidTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [patientForm, setPatientForm] = useState(emptyPatient);
  const [noteForm, setNoteForm] = useState(emptyNote);
  const [paymentForm, setPaymentForm] = useState(emptyPayment);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const clinicRef = useRef('');
  const patientRef = useRef('');
  const patientRequest = useRef(0);
  const mutationRequest = useRef(0);

  const clinic = clinics.find((item) => item._id === clinicId);
  const selectedTooth = useMemo(() => new Set(chart.map((item) => item.tooth)), [chart]);

  const loadClinics = () => api('/api/clinics').then(({ clinics: rows }) => {
    const id = clinicRef.current || rows[0]?._id || '';
    clinicRef.current = id;
    setClinics(rows);
    setClinicId(id);
  });
  const loadPatient = (id, targetClinic = clinicRef.current, reset = true) => {
    const request = ++patientRequest.current;
    if (reset) {
      patientRef.current = id;
      mutationRequest.current += 1;
      setPatientId(id); setPatient(null); setChart([]); setNotes([]); setPayments([]); setPaidTotal(0); setNoteForm(emptyNote); setPaymentForm(emptyPayment); setStatus(''); setLoading(false);
    }
    return api(`/api/clinics/${targetClinic}/emr/patients/${id}`).then((data) => {
      if (request !== patientRequest.current || targetClinic !== clinicRef.current || id !== patientRef.current) return false;
      setPatient(data.patient); setChart(data.chart.teeth || []); setNotes(data.notes); setPayments(data.payments); setPaidTotal(data.paidTotal);
      return true;
    });
  };

  useEffect(() => { loadClinics().catch((error) => setStatus(error.message)); }, []);
  useEffect(() => {
    if (!clinicId) return undefined;
    let current = true;
    api(`/api/clinics/${clinicId}/emr/patients?q=${encodeURIComponent(query)}`)
      .then(({ patients: rows }) => { if (current) setPatients(rows); })
      .catch((error) => { if (current) setStatus(error.message); });
    return () => { current = false; };
  }, [clinicId, query]);

  const changeClinic = (id) => {
    clinicRef.current = id;
    patientRef.current = '';
    patientRequest.current += 1;
    mutationRequest.current += 1;
    setClinicId(id); setPatientId(''); setPatient(null); setPatients([]); setChart([]); setNotes([]); setPayments([]); setPaidTotal(0); setQuery('');
    setPatientForm(emptyPatient); setNoteForm(emptyNote); setPaymentForm(emptyPayment); setStatus(''); setLoading(false);
  };

  const submitPatient = async (event) => {
    event.preventDefault(); setLoading(true);
    const targetClinic = clinicRef.current; const request = ++mutationRequest.current;
    try {
      const data = await api(`/api/clinics/${targetClinic}/emr/patients`, { method: 'POST', body: JSON.stringify(patientForm) }, user.csrfToken);
      if (request === mutationRequest.current && targetClinic === clinicRef.current) {
        patientRef.current = data.patient._id;
        setPatientId(data.patient._id); setPatient(null); setChart([]); setNotes([]); setPayments([]); setPaidTotal(0); setNoteForm(emptyNote); setPaymentForm(emptyPayment);
        if (await loadPatient(data.patient._id, targetClinic, false) && request === mutationRequest.current) { setPatientForm(emptyPatient); setStatus('Pesakit didaftarkan.'); }
      }
    } catch (error) { if (request === mutationRequest.current) setStatus(error.message); } finally { if (request === mutationRequest.current) setLoading(false); }
  };

  const saveChart = async () => {
    setLoading(true);
    const targetClinic = clinicRef.current; const targetPatient = patientRef.current; const request = ++mutationRequest.current;
    try { const { chart: saved } = await api(`/api/clinics/${targetClinic}/emr/patients/${targetPatient}/chart`, { method: 'PUT', body: JSON.stringify({ teeth: chart }) }, user.csrfToken); if (request === mutationRequest.current && targetClinic === clinicRef.current && targetPatient === patientRef.current) { setChart(saved.teeth); setStatus('Carta gigi disimpan.'); } }
    catch (error) { if (request === mutationRequest.current) setStatus(error.message); } finally { if (request === mutationRequest.current) setLoading(false); }
  };

  const addNote = async (event) => {
    event.preventDefault(); setLoading(true);
    const targetClinic = clinicRef.current; const targetPatient = patientRef.current; const request = ++mutationRequest.current;
    try { await api(`/api/clinics/${targetClinic}/emr/patients/${targetPatient}/notes`, { method: 'POST', body: JSON.stringify(noteForm) }, user.csrfToken); if (request === mutationRequest.current && targetClinic === clinicRef.current && targetPatient === patientRef.current) { setNoteForm(emptyNote); await loadPatient(targetPatient, targetClinic, false); if (request === mutationRequest.current && targetPatient === patientRef.current) setStatus('Nota klinikal ditambah.'); } }
    catch (error) { if (request === mutationRequest.current) setStatus(error.message); } finally { if (request === mutationRequest.current) setLoading(false); }
  };

  const addPayment = async (event) => {
    event.preventDefault(); setLoading(true);
    const targetClinic = clinicRef.current; const targetPatient = patientRef.current; const request = ++mutationRequest.current;
    try { await api(`/api/clinics/${targetClinic}/emr/patients/${targetPatient}/payments`, { method: 'POST', body: JSON.stringify(paymentForm) }, user.csrfToken); if (request === mutationRequest.current && targetClinic === clinicRef.current && targetPatient === patientRef.current) { setPaymentForm(emptyPayment); await loadPatient(targetPatient, targetClinic, false); if (request === mutationRequest.current && targetPatient === patientRef.current) setStatus('Bayaran direkodkan.'); } }
    catch (error) { if (request === mutationRequest.current) setStatus(error.message); } finally { if (request === mutationRequest.current) setLoading(false); }
  };

  const updateTooth = (tooth, field, value) => setChart((current) => current.some((item) => item.tooth === tooth)
    ? current.map((item) => item.tooth === tooth ? { ...item, [field]: value } : item)
    : [...current, { tooth, status: field === 'status' ? value : 'sound', surfaces: [], note: '' }]);

  return <main className='min-h-screen bg-[#f4f1e9] text-[#17352d]'>
    <header className='flex min-h-16 items-center justify-between gap-3 border-b border-[#17352d]/15 px-5 py-3 md:px-8'><a className='font-serif text-xl font-bold' href='/dashboard'>← KLINI.CC</a><strong>{user.name}</strong></header>
    <div className='mx-auto max-w-7xl px-5 py-8 md:px-8'>
      <div className='flex flex-wrap items-end justify-between gap-4'><div><p className='text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>EMR</p><h1 className='mt-3 font-serif text-5xl tracking-[-.04em]'>Rekod pesakit</h1><p className='mt-3 text-[#56716b]'>Pendaftaran, carta gigi, nota klinikal, dan bayaran.</p></div><label className='w-full max-w-sm'><span className='mb-2 block text-sm font-bold'>Klinik aktif</span><select className='field' value={clinicId} onChange={(event) => changeClinic(event.target.value)}><option value=''>Pilih klinik</option>{clinics.map((row) => <option key={row._id} value={row._id}>{row.name} · {row.role}</option>)}</select></label></div>
      <p className='mt-5 min-h-6 text-[#b33f25]' role='status'>{status}</p>
      {!clinicId ? <p className='rounded-3xl bg-white p-6'>Cipta atau sertai klinik dahulu.</p> : <div className='mt-4 grid gap-6 lg:grid-cols-[300px_1fr]'>
        <aside className='space-y-5'>
          <section className='rounded-3xl bg-white p-5'><h2 className='font-serif text-2xl'>Cari pesakit</h2><input className='field mt-4' maxLength='80' placeholder='Nama, telefon, atau MRN' value={query} onChange={(event) => setQuery(event.target.value)} /><div className='mt-4 grid gap-2'>{patients.map((row) => <button className={`rounded-xl border p-3 text-left ${row._id === patientId ? 'border-[#d05a3a] bg-[#fff4ef]' : 'border-[#17352d]/10'}`} key={row._id} type='button' onClick={() => loadPatient(row._id).catch((error) => setStatus(error.message))}><strong className='block'>{row.name}</strong><span className='text-sm text-[#56716b]'>{row.medicalRecordNumber} · {row.phone}</span></button>)}</div></section>
          <section className='rounded-3xl bg-white p-5'><h2 className='font-serif text-2xl'>Daftar pesakit</h2><form className='mt-4 grid gap-3' onSubmit={submitPatient}><Field label='Nama penuh' name='name' required value={patientForm.name} onChange={(event) => setPatientForm({ ...patientForm, name: event.target.value })} /><Field label='Telefon' name='phone' required value={patientForm.phone} onChange={(event) => setPatientForm({ ...patientForm, phone: event.target.value })} /><Field label='Tarikh lahir' name='dateOfBirth' type='date' value={patientForm.dateOfBirth} onChange={(event) => setPatientForm({ ...patientForm, dateOfBirth: event.target.value })} /><Field label='No. IC / passport' name='idNumber' value={patientForm.idNumber} onChange={(event) => setPatientForm({ ...patientForm, idNumber: event.target.value })} /><Field label='E-mel' name='email' type='email' value={patientForm.email} onChange={(event) => setPatientForm({ ...patientForm, email: event.target.value })} /><TextArea label='Alergi' name='allergies' value={patientForm.allergies} onChange={(event) => setPatientForm({ ...patientForm, allergies: event.target.value })} /><TextArea label='Amaran perubatan' name='medicalAlerts' value={patientForm.medicalAlerts} onChange={(event) => setPatientForm({ ...patientForm, medicalAlerts: event.target.value })} /><button className='min-h-12 rounded-xl bg-[#17352d] px-5 font-bold text-white disabled:opacity-50' disabled={loading} type='submit'>Daftar pesakit</button></form></section>
        </aside>
        <section>{!patient ? <div className='rounded-3xl bg-white p-8'><h2 className='font-serif text-3xl'>{clinic?.name}</h2><p className='mt-3 text-[#56716b]'>Pilih pesakit atau daftar pesakit baharu untuk membuka rekod.</p></div> : <>
          <article className='rounded-3xl bg-[#17352d] p-6 text-white'><div className='flex flex-wrap items-start justify-between gap-4'><div><p className='text-sm text-[#b8d0c7]'>{patient.medicalRecordNumber}</p><h2 className='mt-2 font-serif text-4xl'>{patient.name}</h2><p className='mt-2 text-[#b8d0c7]'>{patient.phone}{patient.dateOfBirth ? ` · ${new Date(patient.dateOfBirth).toLocaleDateString('ms-MY')}` : ''}</p></div><div className='text-right'><p className='text-sm text-[#b8d0c7]'>Jumlah bayaran</p><strong className='text-3xl'>RM {paidTotal.toFixed(2)}</strong></div></div>{(patient.allergies || patient.medicalAlerts) && <p className='mt-5 rounded-xl bg-white/10 p-3 text-sm'><strong>Amaran:</strong> {[patient.allergies && `Alergi: ${patient.allergies}`, patient.medicalAlerts].filter(Boolean).join(' · ')}</p>}</article>
          <div className='mt-6 grid gap-6 xl:grid-cols-2'>
            <section className='rounded-3xl bg-white p-6 xl:col-span-2'><div className='flex flex-wrap items-center justify-between gap-3'><div><h2 className='font-serif text-3xl'>Carta gigi</h2><p className='mt-1 text-sm text-[#56716b]'>FDI gigi kekal. Gigi tanpa status belum diperiksa.</p></div><button className='rounded-xl bg-[#d05a3a] px-5 py-3 font-bold text-white disabled:opacity-50' disabled={loading} type='button' onClick={saveChart}>Simpan carta</button></div><div className='mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>{Array.from({ length: 32 }, (_, index) => `${Math.floor(index / 8) + 1}${(index % 8) + 1}`).map((tooth) => { const item = chart.find((row) => row.tooth === tooth); return <label className={`rounded-xl border p-3 ${selectedTooth.has(tooth) ? 'border-[#d05a3a] bg-[#fff8f5]' : 'border-[#17352d]/10'}`} key={tooth}><span className='flex items-center justify-between text-sm font-bold'><span>Gigi {tooth}</span><span className='text-[#d05a3a]'>{item?.status === 'caries' ? '!' : ''}</span></span><select className='field mt-2' value={item?.status || ''} onChange={(event) => updateTooth(tooth, 'status', event.target.value)}><option value='' disabled>Belum diperiksa</option>{statuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}</select><input className='field mt-2 text-sm disabled:bg-[#f4f1e9]' disabled={!item} placeholder={item ? 'Permukaan: M,D,B,L,O,I' : 'Pilih status dahulu'} value={item?.surfaces?.join(',') || ''} onChange={(event) => updateTooth(tooth, 'surfaces', event.target.value.split(',').map((part) => part.trim().toUpperCase()).filter(Boolean))} /></label>; })}</div></section>
            <section className='rounded-3xl bg-white p-6'><h2 className='font-serif text-3xl'>Nota klinikal</h2><form className='mt-5 grid gap-3' onSubmit={addNote}><TextArea label='Subjektif' maxLength='4000' value={noteForm.subjective} onChange={(event) => setNoteForm({ ...noteForm, subjective: event.target.value })} /><TextArea label='Objektif' maxLength='4000' value={noteForm.objective} onChange={(event) => setNoteForm({ ...noteForm, objective: event.target.value })} /><TextArea label='Penilaian / diagnosis' maxLength='4000' required value={noteForm.assessment} onChange={(event) => setNoteForm({ ...noteForm, assessment: event.target.value })} /><TextArea label='Pelan rawatan' maxLength='4000' required value={noteForm.plan} onChange={(event) => setNoteForm({ ...noteForm, plan: event.target.value })} /><button className='rounded-xl bg-[#17352d] px-5 py-3 font-bold text-white disabled:opacity-50' disabled={loading} type='submit'>Tambah nota</button></form><div className='mt-6 grid gap-3'>{notes.map((note) => <article className='rounded-2xl border border-[#17352d]/10 p-4' key={note._id}><p className='text-xs text-[#56716b]'>{new Date(note.createdAt).toLocaleString('ms-MY')}</p>{note.subjective && <p className='mt-3 whitespace-pre-wrap text-sm'><strong>S:</strong> {note.subjective}</p>}{note.objective && <p className='mt-2 whitespace-pre-wrap text-sm'><strong>O:</strong> {note.objective}</p>}<p className='mt-2 whitespace-pre-wrap text-sm'><strong>A:</strong> {note.assessment}</p><p className='mt-2 whitespace-pre-wrap text-sm'><strong>P:</strong> {note.plan}</p></article>)}</div></section>
            <section className='rounded-3xl bg-white p-6'><h2 className='font-serif text-3xl'>Bayaran</h2><p className='mt-2 rounded-xl bg-[#fff4ef] p-3 text-sm text-[#8a321f]'>Jangan masukkan nombor kad, CVV/CVC, PIN, atau OTP bank.</p><form className='mt-5 grid gap-3' onSubmit={addPayment}><Field label='Amaun RM' min='0.01' name='amount' required step='0.01' type='number' value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} /><label className='block'><span className='mb-2 block text-sm font-bold'>Kaedah</span><select className='field' value={paymentForm.method} onChange={(event) => setPaymentForm({ ...paymentForm, method: event.target.value })}><option value='cash'>Tunai</option><option value='card'>Kad</option><option value='bank_transfer'>Bank transfer</option><option value='online'>Online</option><option value='other'>Lain-lain</option></select></label><label className='block'><span className='mb-2 block text-sm font-bold'>Keterangan</span><select className='field' value={paymentForm.description} onChange={(event) => setPaymentForm({ ...paymentForm, description: event.target.value })}><option value='Other'>Lain-lain</option><option value='Consultation'>Consultation</option><option value='Deposit'>Deposit</option><option value='Treatment'>Treatment</option><option value='Refund'>Refund</option></select></label><Field autoComplete='off' label='Rujukan selamat (ID transaksi sahaja)' maxLength='120' pattern='[A-Za-z0-9][A-Za-z0-9._-]{0,119}' value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} /><button className='rounded-xl bg-[#17352d] px-5 py-3 font-bold text-white disabled:opacity-50' disabled={loading} type='submit'>Rekod bayaran</button></form><div className='mt-6 grid gap-3'>{payments.map((payment) => <article className='flex justify-between gap-3 rounded-2xl border border-[#17352d]/10 p-4' key={payment._id}><div><strong>{payment.description || 'Bayaran rawatan'}</strong><p className='text-sm text-[#56716b]'>{new Date(payment.createdAt).toLocaleString('ms-MY')} · {payment.method}</p></div><strong>RM {payment.amount.toFixed(2)}</strong></article>)}</div></section>
          </div>
        </>}</section>
      </div>}
    </div>
  </main>;
}
