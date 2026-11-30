import SecurityPanel from './SecurityPanel';

const modules = [
  {
    name: 'Make Your Website',
    description: 'Bina, semak, dan terbitkan website klinik anda.',
    href: '/dashboard/website',
    action: 'Buka editor',
    available: true,
  },
  {
    name: 'Locum',
    description: 'Cari atau iklankan kekosongan locum untuk klinik.',
    href: '/dashboard/locum',
    action: 'Cari atau cipta locum',
    available: true,
  },
  {
    name: 'Appointment',
    description: 'Urus permohonan janji temu pesakit dalam satu tempat.',
    href: '/dashboard/appointment',
    action: 'Urus appointment',
    available: true,
  },
  {
    name: 'EMR',
    description: 'Daftar pesakit, carta gigi, nota klinikal, dan bayaran.',
    href: '/dashboard/emr',
    action: 'Buka EMR',
    available: true,
  },
  {
    name: 'AI Ops',
    description: 'Draf balas WhatsApp, recall 6 bulan, dan pek lawatan pertama. Staf kaunter luluskan.',
    href: '/dashboard/ops',
    action: 'Buka pembantu kaunter',
    available: true,
  },
];

export default function ModulesPage({ user }) {
  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': user.csrfToken } });
    location.href = '/';
  };

  return (
    <main className='min-h-screen bg-[#f4f1e9] text-[#17352d]'>
      <header className='flex min-h-16 items-center justify-between gap-3 border-b border-[#17352d]/15 px-5 py-3 md:px-8'>
        <a className='font-serif text-xl font-bold' href='/'>KLINI.CC</a>
        <div className='flex items-center gap-3 text-sm'>
          <span>{user.name}</span>
          <button className='font-bold underline' type='button' onClick={logout}>Keluar</button>
        </div>
      </header>
      <section className='mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24'>
        <p className='text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>Dashboard</p>
        <h1 className='mt-4 max-w-3xl font-serif text-5xl leading-none tracking-[-.04em] md:text-7xl'>Alat digital untuk klinik anda.</h1>
        <div className='mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4'>
          {modules.map((module, index) => (
            <article className='flex min-h-72 flex-col rounded-3xl border border-[#17352d]/15 bg-white p-7' key={module.name}>
              <span className='text-sm font-bold text-[#d05a3a]'>0{index + 1}</span>
              <h2 className='mt-8 font-serif text-3xl'>{module.name}</h2>
              <p className='mt-4 leading-7 text-[#56716b]'>{module.description}</p>
              {!module.available && <span className='mt-5 w-fit rounded-full bg-[#e8eee9] px-3 py-1 text-xs font-bold'>Akan datang</span>}
              <a className='mt-auto pt-8 font-bold underline underline-offset-4' href={module.href}>{module.action}</a>
            </article>
          ))}
        </div>
        <SecurityPanel user={user} />
      </section>
    </main>
  );
}