import { useState } from 'react';

import Shell from './Shell';
import { appUrl } from './domain';

export default function HomePage({ user }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);

  const search = async (event) => {
    event.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    const response = await fetch(`/api/sites/search?q=${encodeURIComponent(query)}`);
    const data = await response.json();
    setResults(response.ok ? data.sites : []);
    setSearched(true);
    setSearching(false);
  };

  return (
    <Shell user={user}>
      <main>
        <section className='mx-auto grid min-h-[720px] max-w-7xl items-center gap-14 px-5 py-16 md:px-8 lg:grid-cols-[1.05fr_.95fr] lg:py-24'>
          <div>
            <p className='mb-6 text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>Website untuk klinik Malaysia</p>
            <h1 className='max-w-3xl font-serif text-[clamp(4rem,9vw,8.2rem)] leading-[.82] tracking-[-.065em]'>Page klinik yang percuma.</h1>
            <p className='mt-9 max-w-xl text-lg leading-8 text-[#56716b]'>Ada design dari Canva, Gemini, atau HTML sendiri? Tampal, semak, dan terbitkan terus di alamat mudah seperti <strong className='text-[#153c35]'>klini.cc/izzuddin</strong>.</p>
            <div className='mt-9 flex flex-wrap gap-3'>
              <a className='rounded-full bg-[#153c35] px-6 py-3.5 font-bold text-white hover:bg-[#24594f]' href={appUrl(user ? '/dashboard' : '/login?mode=register')}>Terbitkan percuma</a>
              <a className='rounded-full border border-[#153c35]/25 px-6 py-3.5 font-bold hover:border-[#153c35]' href={appUrl('/login')}>Log masuk</a>
            </div>
          </div>
          <div className='relative mx-auto w-full max-w-xl border-y border-[#153c35]/20 py-7'>
            <div className='rounded-[2rem] bg-[#153c35] p-4 shadow-[0_30px_70px_rgba(21,60,53,.18)]'>
              <div className='mb-4 flex items-center gap-2 px-2 text-xs text-[#9eb5b0]'><i className='size-2 rounded-full bg-[#d05a3a]' /> klini.cc/izzuddin</div>
              <div className='min-h-96 rounded-[1.25rem] bg-[#fffdf8] p-8 md:p-12'>
                <p className='text-xs font-bold tracking-[.18em] text-[#d05a3a]'>KLINIK KELUARGA</p>
                <h2 className='mt-16 font-serif text-5xl leading-none'>Rawatan baik.<br />Dekat dengan anda.</h2>
                <p className='mt-6 text-[#56716b]'>Buka setiap hari · 8 pagi – 10 malam</p>
                <span className='mt-12 inline-block rounded-full bg-[#d05a3a] px-5 py-3 font-bold text-white'>Hubungi klinik</span>
              </div>
            </div>
          </div>
        </section>
        <section className='border-t border-[#153c35]/15 bg-[#fffdf8] px-5 py-20 md:px-8'>
          <div className='mx-auto max-w-4xl'>
            <p className='text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>Direktori klinik</p>
            <h2 className='mt-4 font-serif text-5xl leading-none tracking-[-.04em] md:text-7xl'>Cari klinik.</h2>
            <form className='mt-8 flex flex-col gap-3 sm:flex-row' onSubmit={search}>
              <label className='sr-only' htmlFor='clinic-search'>Nama klinik atau alamat Klini</label>
              <input id='clinic-search' className='min-h-14 flex-1 rounded-full border border-[#153c35]/20 bg-white px-6 outline-none focus:ring-2 focus:ring-[#d05a3a]' maxLength='80' placeholder='Contoh: Klinik Izzuddin' required value={query} onChange={(event) => setQuery(event.target.value)} />
              <button className='min-h-14 rounded-full bg-[#d05a3a] px-7 font-bold text-white hover:bg-[#b84b30] disabled:opacity-60' disabled={searching} type='submit'>{searching ? 'Mencari…' : 'Cari klinik'}</button>
            </form>
            {searched && (
              <div className='mt-8' aria-live='polite'>
                {results.length ? (
                  <ul className='grid gap-3 sm:grid-cols-2'>
                    {results.map((clinic) => (
                      <li key={clinic.slug}>
                        <a className='block rounded-2xl border border-[#153c35]/15 bg-white p-5 hover:border-[#153c35]' href={clinic.url}>
                          <strong className='block font-serif text-2xl'>{clinic.name}</strong>
                          <span className='mt-2 block text-sm text-[#56716b]'>klini.cc/{clinic.slug}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : <p className='rounded-2xl bg-[#f4f1e9] p-5'>Tiada klinik ditemui. Cuba nama atau alamat lain.</p>}
              </div>
            )}
          </div>
        </section>
        <section className='bg-[#153c35] px-5 py-24 text-[#f7f5ef] md:px-8'>
          <div className='mx-auto grid max-w-7xl gap-12 lg:grid-cols-[.7fr_1.3fr]'>
            <p className='text-xs font-bold uppercase tracking-[.2em] text-[#ef9b82]'>Cara ia berfungsi</p>
            <ol className='divide-y divide-white/15 font-serif text-3xl md:text-5xl'>
              <li className='grid grid-cols-[3rem_1fr] gap-3 py-7'><span className='text-base text-[#9eb5b0]'>01</span><span>Cipta HTML di mana-mana.</span></li>
              <li className='grid grid-cols-[3rem_1fr] gap-3 py-7'><span className='text-base text-[#9eb5b0]'>02</span><span>Tampal dan lihat preview.</span></li>
              <li className='grid grid-cols-[3rem_1fr] gap-3 py-7'><span className='text-base text-[#9eb5b0]'>03</span><span>Terbit di URL klinik anda.</span></li>
            </ol>
          </div>
        </section>
      </main>
    </Shell>
  );
}
