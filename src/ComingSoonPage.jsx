export default function ComingSoonPage({ module }) {
  const appointment = module === 'Appointment';

  return (
    <main className='grid min-h-screen place-items-center bg-[#f4f1e9] px-5 text-[#17352d]'>
      <section className='w-full max-w-3xl rounded-3xl border border-[#17352d]/15 bg-white p-8 md:p-14'>
        <a className='text-sm font-bold underline' href='/dashboard'>← Kembali ke dashboard</a>
        <p className='mt-12 text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>Modul akan datang</p>
        <h1 className='mt-4 font-serif text-6xl tracking-[-.04em]'>{module}</h1>
        <p className='mt-6 max-w-xl text-lg leading-8 text-[#56716b]'>
          {appointment
            ? 'Klinik akan dapat menetapkan servis, waktu operasi, dan mengurus permohonan janji temu pesakit.'
            : 'Klinik akan dapat mengiklankan kekosongan, manakala petugas kesihatan boleh mencari dan memohon locum.'}
        </p>
        <p className='mt-8 rounded-2xl bg-[#e8eee9] p-5 font-bold'>Belum menerima data atau permohonan.</p>
      </section>
    </main>
  );
}