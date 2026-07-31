import { useEffect, useState } from 'react';
import { api } from './api';

const Field = ({ label, ...props }) => <label className='block'><span className='mb-2 block text-sm font-bold'>{label}</span><input className='field' {...props} /></label>;

export default function ClinicPage({ user, module }) {
  const [clinics, setClinics] = useState([]);
  const [clinicId, setClinicId] = useState('');
  const [items, setItems] = useState([]);
  const [publicLocums, setPublicLocums] = useState([]);
  const [status, setStatus] = useState('');
  const clinic = clinics.find((item) => item._id === clinicId);
  const loadClinics = () => api('/api/clinics').then(({ clinics: rows }) => { setClinics(rows); setClinicId((id) => id || rows[0]?._id || ''); });
  useEffect(() => { loadClinics().catch((error) => setStatus(error.message)); }, []);
  useEffect(() => { if (!clinicId) return; api(`/api/clinics/${clinicId}/${module}s`).then((data) => setItems(data[`${module}s`])).catch((error) => setStatus(error.message)); }, [clinicId, module]);
  useEffect(() => { if (module === 'locum') api('/api/locums').then(({ locums }) => setPublicLocums(locums)); }, [module]);

  const createClinic = async (event) => { event.preventDefault(); try { await api('/api/clinics', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }, user.csrfToken); event.currentTarget.reset(); await loadClinics(); setStatus('Klinik dicipta.'); } catch (error) { setStatus(error.message); } };
  const create = async (event) => { event.preventDefault(); try { await api(`/api/clinics/${clinicId}/${module}s`, { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }, user.csrfToken); event.currentTarget.reset(); const data = await api(`/api/clinics/${clinicId}/${module}s`); setItems(data[`${module}s`]); setStatus(module === 'locum' ? 'Iklan locum diterbitkan.' : 'Appointment dicipta.'); } catch (error) { setStatus(error.message); } };
  const apply = async (id) => { try { const data = await api(`/api/locums/${id}/apply`, { method: 'POST' }, user.csrfToken); setStatus(data.msg); } catch (error) { setStatus(error.message); } };

  return <main className='min-h-screen bg-[#f4f1e9] p-5 text-[#17352d] md:p-8'><header className='mx-auto flex max-w-7xl justify-between border-b border-[#17352d]/15 pb-5'><a className='font-serif text-xl font-bold' href='/dashboard'>← KLINI.CC</a><strong>{user.name}</strong></header><div className='mx-auto grid max-w-7xl gap-8 py-10 lg:grid-cols-[320px_1fr]'>
    <aside><h1 className='font-serif text-4xl'>{module === 'locum' ? 'Locum' : 'Appointment'}</h1><p className='mt-2 text-[#56716b]'>Data diasingkan ikut klinik dan membership.</p>
      <label className='mt-6 block'><span className='mb-2 block font-bold'>Klinik aktif</span><select className='field' value={clinicId} onChange={(event) => setClinicId(event.target.value)}><option value=''>Pilih klinik</option>{clinics.map((row) => <option key={row._id} value={row._id}>{row.name} · {row.role}</option>)}</select></label>
      <details className='mt-6 border-t pt-5'><summary className='cursor-pointer font-bold'>Cipta klinik</summary><form className='mt-4 space-y-3' onSubmit={createClinic}><Field label='Nama klinik' name='name' required /><Field label='Bandar' name='city' required /><Field label='Negeri' name='state' required /><button className='min-h-11 rounded-xl bg-[#17352d] px-5 font-bold text-white'>Cipta</button></form></details>
    </aside>
    <section><p className='mb-5 min-h-6 text-[#b33f25]' role='status'>{status}</p>{clinicId ? <><h2 className='font-serif text-3xl'>{clinic?.name}</h2><form className='mt-6 grid gap-4 rounded-3xl bg-white p-6 md:grid-cols-2' onSubmit={create}>
      {module === 'locum' ? <><Field label='Tajuk' name='title' required /><Field label='Kadar RM' min='0' name='rate' step='0.01' type='number' required /><Field label='Mula' name='startsAt' type='datetime-local' required /><Field label='Tamat' name='endsAt' type='datetime-local' required /><label className='md:col-span-2'><span className='mb-2 block font-bold'>Nota</span><textarea className='field min-h-28' name='notes' /></label></> : <><Field label='Nama pesakit' name='patientName' required /><Field label='Telefon' name='patientPhone' required /><Field label='Masa' name='startsAt' type='datetime-local' required /><Field label='Sebab' name='reason' /></>}
      <button className='min-h-12 rounded-xl bg-[#d05a3a] px-5 font-bold text-white md:col-span-2'>{module === 'locum' ? 'Terbit iklan locum' : 'Cipta appointment'}</button></form><div className='mt-8 grid gap-3'>{items.map((item) => <article className='rounded-2xl border bg-white p-5' key={item._id}><strong>{item.title || item.patientName}</strong><p>{new Date(item.startsAt).toLocaleString('ms-MY')} · {item.status}</p>{item.rate != null && <p>RM {item.rate}</p>}</article>)}</div></> : <p>Cipta atau sertai klinik dahulu.</p>}
      {module === 'locum' && <div className='mt-12'><h2 className='font-serif text-3xl'>Cari locum terbuka</h2><div className='mt-5 grid gap-3'>{publicLocums.map((item) => <article className='rounded-2xl bg-[#17352d] p-5 text-white' key={item._id}><strong>{item.title}</strong><p>{item.clinic?.name} · {item.clinic?.city}, {item.clinic?.state}</p><p>{new Date(item.startsAt).toLocaleString('ms-MY')} · RM {item.rate}</p><button className='mt-3 rounded-full bg-white px-4 py-2 font-bold text-[#17352d]' onClick={() => apply(item._id)}>Mohon</button></article>)}</div></div>}
    </section></div></main>;
}
