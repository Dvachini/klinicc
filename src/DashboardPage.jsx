import { useEffect, useRef, useState } from 'react';

import ImageLibrary from './ImageLibrary';
import { publicUrl } from './domain';

const example = `<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Klinik Saya</title><style>body{font-family:sans-serif;margin:0;padding:4rem 2rem;color:#17352d}main{max-width:720px;margin:auto}h1{font-size:clamp(2.5rem,8vw,5rem);line-height:.95}</style></head><body><main><p>BUKA SETIAP HARI</p><h1>Klinik Saya</h1><p>Rawatan mesra untuk seluruh keluarga.</p></main></body></html>`;

const clinicPrompt = `Create one complete, professional, self-contained HTML website for a Malaysian clinic.

Return HTML only. Start with <!doctype html> and end with </html>. Put CSS inside <style> and JavaScript inside <script>. Do not require npm, build tools, or separate files.

Clinic profile:
- Clinic name: [CLINIC NAME]
- Clinic type: [DENTAL / MEDICAL / SPECIALIST]
- Tagline: [SHORT PROMISE]
- About: [HISTORY, PATIENT GROUP, CARE PHILOSOPHY]
- Services: [LIST MAIN SERVICES]
- Principal doctor: [NAME, ROLE, SHORT PROFILE]
- Facilities: [ROOMS, X-RAY, STERILISATION, EQUIPMENT, ACCESSIBILITY]
- Opening hours: [DAYS AND HOURS]
- Address: [FULL ADDRESS]
- WhatsApp: [PHONE NUMBER]
- Google Maps URL: [URL]
- Logo URL: [PASTE URL FROM KLINI IMAGE LIBRARY]
- Clinic photos: [PASTE URLS FROM KLINI IMAGE LIBRARY]
- Patient reviews: [OPTIONAL REAL REVIEWS ONLY]

Design direction:
- Clean, calm, trustworthy clinic identity
- Mobile-first and responsive
- Strong readable typography and accessible contrast
- Clear WhatsApp and Maps actions
- Sections for hero, about, services, doctor, facilities, hours/location, and contact
- Semantic HTML, keyboard focus states, 44px minimum tap targets
- No fake awards, fake statistics, fake testimonials, or unsupported medical claims
- Use supplied clinic facts only; label missing content as placeholder
- Make external links open safely with rel="noopener noreferrer"`;

export default function DashboardPage({ user }) {
  const [slug, setSlug] = useState('klinik-saya');
  const [html, setHtml] = useState(example);
  const [status, setStatus] = useState('');
  const [publishedUrl, setPublishedUrl] = useState('');
  const previewForm = useRef(null);
  const source = /canva\.com/i.test(html) ? 'Canva embed' : /<html[\s>]/i.test(html) ? 'Full HTML' : 'HTML snippet';

  useEffect(() => {
    fetch('/api/sites/mine').then((response) => response.json()).then(({ site }) => {
      if (site) {
        setSlug(site.slug);
        setHtml(site.html);
        setPublishedUrl(`/${site.slug}`);
      }
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => previewForm.current?.requestSubmit(), 350);
    return () => clearTimeout(timer);
  }, [html]);

  const publish = async () => {
    const localImages = [...html.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)]
      .map((match) => match[1])
      .filter((src) => !/^(https?:|data:|blob:|\/\/)/i.test(src));
    if (localImages.length && !window.confirm(`Gambar lokal tidak boleh dimuatkan / Local images cannot load: ${localImages.join(', ')}.\n\nTerbitkan juga? / Publish anyway?`)) return;
    setStatus('Menerbitkan… / Publishing…');
    const response = await fetch(`/api/sites/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': user.csrfToken },
      body: JSON.stringify({ html }),
    });
    const data = await response.json();
    if (!response.ok) return setStatus(data.msg);
    setPublishedUrl(data.url);
    setStatus(`Diterbitkan / Published: ${publicUrl(data.url)}`);
  };

  const pasteHtml = async () => {
    try {
      const value = await navigator.clipboard.readText();
      if (!value.trim()) return setStatus('Clipboard kosong.');
      setHtml(value);
      setStatus('HTML ditampal dari clipboard.');
    } catch {
      setStatus('Browser tidak benarkan clipboard. Tekan dalam editor dan tampal secara manual.');
    }
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(clinicPrompt);
      setStatus('Prompt profil klinik disalin. Tampal dalam Gemini.');
    } catch {
      setStatus('Tidak dapat salin prompt. Pilih teks prompt dan salin manual.');
    }
  };

  const clearHtml = () => {
    if (!window.confirm('Padam semua HTML dalam editor?')) return;
    setHtml('');
    setStatus('Editor dikosongkan.');
  };

  const insertImage = (image) => {
    const url = publicUrl(image.url);
    const alt = image.name.replace(/["<>]/g, '');
    const localImage = /(<img\b[^>]*\bsrc=)["'](?!https?:|data:|blob:|\/\/)[^"']+["']/i;

    setHtml((current) => {
      if (localImage.test(current)) {
        setStatus('Gambar lokal pertama diganti. / First local image replaced.');
        return current.replace(localImage, `$1"${url}"`);
      }
      const imageHtml = `<img src="${url}" alt="${alt}" loading="lazy">`;
      setStatus('Kod gambar dimasukkan. / Image code inserted.');
      return current.includes('</body>') ? current.replace('</body>', `${imageHtml}\n</body>`) : `${current}\n${imageHtml}`;
    });
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': user.csrfToken } });
    location.href = '/';
  };

  return (
    <main className='min-h-screen bg-[#f4f1e9] text-[#17352d]'>
      <header className='flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[#17352d]/15 px-5 py-3 md:px-8'>
        <a className='font-serif text-xl font-bold' href='/dashboard'>← KLINI.CC</a>
        <div className='flex items-center gap-3 text-sm'>
          <span>{user.name}</span>
          <button className='font-bold underline' type='button' onClick={logout}>Keluar</button>
        </div>
      </header>

      <div className='grid min-h-[calc(100vh-65px)] lg:grid-cols-[minmax(390px,.78fr)_1.22fr]'>
        <section className='flex flex-col border-b border-[#17352d]/15 p-5 md:p-8 lg:border-b-0 lg:border-r'>
          <p className='text-xs font-bold uppercase tracking-[.18em] text-[#d05a3a]'>Editor website</p>
          <h1 className='mt-4 font-serif text-5xl leading-none tracking-[-.04em]'>Tampal. Semak. Terbit.</h1>

          <div className='mt-8 border-y border-[#17352d]/15 text-sm'>
            <details className='py-4'>
              <summary className='cursor-pointer font-bold'>Bina website dengan Gemini</summary>
              <p className='mt-3 leading-6 text-[#56716b]'>Prompt lengkap merangkumi profil, servis, doktor, fasiliti, waktu operasi, WhatsApp, Maps, dan keperluan aksesibiliti.</p>
              <button className='mt-3 min-h-11 rounded-full border border-[#17352d]/25 px-4 font-bold hover:border-[#17352d]' type='button' onClick={copyPrompt}>Salin prompt profil klinik</button>
              <textarea className='mt-3 h-36 w-full resize-y rounded-xl border border-[#17352d]/20 bg-white p-3 font-mono text-xs leading-5' readOnly value={clinicPrompt} />
            </details>
            <details className='border-t border-[#17352d]/15 py-4'>
              <summary className='cursor-pointer font-bold'>Import dari Canva</summary>
              <ol className='mt-3 list-decimal space-y-2 pl-5 leading-6 text-[#56716b]'>
                <li>Buka design Canva dan pilih <strong>Share</strong>.</li>
                <li>Pilih <strong>More</strong>, kemudian <strong>Embed</strong>.</li>
                <li>Salin <strong>HTML embed code</strong>.</li>
                <li>Tekan <strong>Padam HTML</strong>, kemudian <strong>Tampal HTML</strong>.</li>
              </ol>
            </details>
            <ImageLibrary csrfToken={user.csrfToken} onInsert={insertImage} onStatus={setStatus} />
          </div>

          <label className='mt-7 block'>
            <span className='mb-2 block text-sm font-bold'>Alamat website</span>
            <span className='flex min-h-12 items-center rounded-xl border border-[#17352d]/20 bg-white focus-within:ring-2 focus-within:ring-[#d05a3a]'>
              <span className='pl-4 text-[#6c817b]'>klini.cc/</span>
              <input className='min-w-0 flex-1 bg-transparent px-1 py-3 outline-none' pattern='[a-z0-9-]{3,48}' required value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase())} />
            </span>
          </label>

          <button className='mt-5 min-h-12 rounded-xl bg-[#17352d] px-6 font-bold text-white hover:bg-[#24594f]' type='button' onClick={publish}>Terbitkan website</button>
          {publishedUrl && <a className='mt-3 text-center text-sm font-bold underline underline-offset-4' href={publicUrl(publishedUrl)} rel='noopener noreferrer' target='_blank'>Buka website diterbitkan</a>}
          <p className='mt-3 min-h-6 text-sm text-[#56716b]' role='status'>{status}</p>
        </section>

        <section className='grid min-h-[780px] grid-rows-2 bg-[#e7e1d4] p-3 md:p-5'>
          <div className='flex min-h-0 flex-col overflow-hidden rounded-t-2xl bg-[#10231e]'>
            <div className='flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 text-xs font-bold uppercase tracking-[.14em] text-[#d8e3df]'>
              <span>HTML <span className='ml-2 rounded-full bg-white/10 px-3 py-1 normal-case tracking-normal text-[#a9beb8]'>{source}</span></span>
              <span className='flex gap-2 normal-case tracking-normal'>
                <button className='min-h-9 rounded-lg border border-white/20 px-3 hover:bg-white/10' type='button' onClick={clearHtml}>Padam HTML</button>
                <button className='min-h-9 rounded-lg bg-white px-3 text-[#10231e] hover:bg-[#e6eee9]' type='button' onClick={pasteHtml}>Tampal HTML</button>
              </span>
            </div>
            <textarea className='min-h-0 flex-1 resize-none bg-transparent p-4 font-mono text-sm leading-6 text-[#e6eee9] outline-none' placeholder='Tampal full HTML atau Canva embed code di sini…' spellCheck='false' value={html} onChange={(event) => setHtml(event.target.value)} />
          </div>

          <div className='flex min-h-0 flex-col overflow-hidden rounded-b-2xl bg-white'>
            <div className='flex min-h-12 items-center justify-between border-b border-[#17352d]/10 px-4 text-xs font-bold uppercase tracking-[.14em]'>
              <span>Live preview</span>
              <button className='rounded-lg border border-[#17352d]/20 px-3 py-2 normal-case tracking-normal' type='button' onClick={() => previewForm.current?.requestSubmit()}>Muat semula</button>
            </div>
            <iframe className='h-full w-full border-0' name='site-preview' sandbox='allow-forms allow-modals allow-popups allow-scripts' title='Website preview' />
            <form ref={previewForm} action='/api/sites/preview' method='post' target='site-preview'>
              <textarea name='html' readOnly value={html} hidden />
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
