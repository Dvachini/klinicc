import { useEffect, useState } from 'react';

const example = `<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Klinik Saya</title><style>body{font-family:sans-serif;margin:0;padding:4rem 2rem;color:#17352d}main{max-width:720px;margin:auto}h1{font-size:clamp(2.5rem,8vw,5rem);line-height:.95}</style></head><body><main><p>BUKA SETIAP HARI</p><h1>Klinik Saya</h1><p>Rawatan mesra untuk seluruh keluarga.</p></main></body></html>`;

export default function DashboardPage({ user }) {
  const [slug, setSlug] = useState('klinik-saya');
  const [html, setHtml] = useState(example);
  const [status, setStatus] = useState('');
  const source = /canva\.com/i.test(html) ? 'Canva embed' : /<html[\s>]/i.test(html) ? 'Full HTML' : 'HTML snippet';

  useEffect(() => {
    fetch('/api/sites/mine').then((response) => response.json()).then(({ site }) => {
      if (site) { setSlug(site.slug); setHtml(site.html); }
    });
  }, []);

  const publish = async (event) => {
    event.preventDefault(); setStatus('Menerbitkan…');
    const response = await fetch(`/api/sites/${encodeURIComponent(slug)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ html }) });
    const data = await response.json();
    setStatus(response.ok ? `Diterbitkan di klini.cc${data.url}` : data.msg);
  };


  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/'; };

  return (
    <main className='min-h-screen bg-[#f4f1e9] text-[#17352d]'>
      <header className='flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[#17352d]/15 px-5 py-3 md:px-8'>
        <a className='font-serif text-xl font-bold' href='/'>KLINI.CC</a>
        <div className='flex items-center gap-3 text-sm'><span>{user.name}</span><button className='font-bold underline' type='button' onClick={logout}>Keluar</button></div>
      </header>
      <form className='grid min-h-[calc(100vh-65px)] lg:grid-cols-[minmax(350px,.75fr)_1.25fr]' onSubmit={publish}>
        <section className='flex flex-col border-b border-[#17352d]/15 p-5 md:p-8 lg:border-b-0 lg:border-r'>
          <p className='text-xs font-bold uppercase tracking-[.18em] text-[#d05a3a]'>Editor website</p>
          <h1 className='mt-4 font-serif text-5xl leading-none tracking-[-.04em]'>Tampal. Semak. Terbit.</h1>
          <div className='mt-8 border-y border-[#17352d]/15 text-sm'>
            <details className='group py-4'>
              <summary className='cursor-pointer font-bold'>Import dari Canva</summary>
              <ol className='mt-3 list-decimal space-y-2 pl-5 leading-6 text-[#56716b]'>
                <li>Buka design Canva, pilih <strong>Share</strong>.</li>
                <li>Pilih <strong>More</strong>, kemudian <strong>Embed</strong>.</li>
                <li>Pilih <strong>Embed</strong> dan salin <strong>HTML embed code</strong>.</li>
                <li>Padam kandungan editor, kemudian tampal kod itu.</li>
              </ol>
            </details>
            <details className='border-t border-[#17352d]/15 py-4'>
              <summary className='cursor-pointer font-bold'>Import dari Gemini</summary>
              <ol className='mt-3 list-decimal space-y-2 pl-5 leading-6 text-[#56716b]'>
                <li>Minta Gemini: <strong>“Create one complete self-contained HTML clinic website.”</strong></li>
                <li>Salin semua kod dari <code>&lt;!doctype html&gt;</code> hingga <code>&lt;/html&gt;</code>.</li>
                <li>Padam kandungan editor, kemudian tampal semua kod.</li>
              </ol>
            </details>
          </div>
          <label className='mt-7 block'><span className='mb-2 block text-sm font-bold'>Alamat website</span><span className='flex min-h-12 items-center rounded-xl border border-[#17352d]/20 bg-white focus-within:ring-2 focus-within:ring-[#d05a3a]'><span className='pl-4 text-[#6c817b]'>klini.cc/</span><input className='min-w-0 flex-1 bg-transparent px-1 py-3 outline-none' pattern='[a-z0-9-]{3,48}' required value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase())} /></span></label>
          <button className='mt-5 min-h-12 rounded-xl bg-[#17352d] px-6 font-bold text-white hover:bg-[#24594f]' type='submit'>Terbitkan website</button>
          <p className='mt-3 min-h-6 text-sm text-[#56716b]' role='status'>{status}</p>
        </section>
        <section className='grid min-h-[760px] grid-rows-2 bg-[#e7e1d4] p-3 md:p-5'>
          <label className='flex min-h-0 flex-col overflow-hidden rounded-t-2xl bg-[#10231e]'><span className='flex items-center justify-between border-b border-white/10 px-4 py-3 text-xs font-bold uppercase tracking-[.14em] text-[#d8e3df]'>HTML <span className='rounded-full bg-white/10 px-3 py-1 normal-case tracking-normal text-[#a9beb8]'>{source}</span></span><textarea className='min-h-0 flex-1 resize-none bg-transparent p-4 font-mono text-sm leading-6 text-[#e6eee9] outline-none' placeholder='Tampal full HTML atau Canva embed code di sini…' spellCheck='false' value={html} onChange={(event) => setHtml(event.target.value)} /></label>
          <div className='flex min-h-0 flex-col overflow-hidden rounded-b-2xl bg-white'><div className='border-b border-[#17352d]/10 px-4 py-3 text-xs font-bold uppercase tracking-[.14em]'>Live preview</div><iframe className='h-full w-full border-0' sandbox='allow-forms allow-modals allow-popups allow-scripts' srcDoc={html} title='Website preview' /></div>
        </section>
      </form>
    </main>
  );
}
