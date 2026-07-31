import { useEffect, useRef, useState } from 'react';

import { publicUrl } from './domain';

const formatSize = (bytes) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function ImageLibrary({ csrfToken, onInsert, onStatus }) {
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [language, setLanguage] = useState('ms');
  const input = useRef(null);
  const english = language === 'en';

  useEffect(() => {
    let active = true;
    fetch('/api/images')
      .then((response) => response.json().then((data) => ({ ok: response.ok, data })))
      .then(({ ok, data }) => {
        if (active && ok) setImages(data.images);
      });
    return () => { active = false; };
  }, []);

  const upload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setUploading(true);
    onStatus(english ? 'Processing image…' : 'Memproses gambar…');
    const body = new FormData();
    body.append('image', file);
    const response = await fetch('/api/images', { method: 'POST', headers: { 'X-CSRF-Token': csrfToken }, body });
    const data = await response.json();
    setUploading(false);
    event.target.value = '';
    if (!response.ok) return onStatus(data.msg);
    setImages((current) => [data.image, ...current]);
    onStatus(english ? 'Image uploaded successfully.' : 'Gambar berjaya dimuat naik.');
  };

  const copyUrl = async (url) => {
    const fullUrl = publicUrl(url);
    try {
      await navigator.clipboard.writeText(fullUrl);
      onStatus(english ? 'Image URL copied.' : 'URL gambar disalin.');
    } catch {
      onStatus(fullUrl);
    }
  };

  const remove = async (image) => {
    if (!window.confirm(english ? `Delete ${image.name}? HTML using this image will break.` : `Padam ${image.name}? HTML yang menggunakan gambar ini akan rosak.`)) return;
    const response = await fetch(`/api/images/${image.id}`, { method: 'DELETE', headers: { 'X-CSRF-Token': csrfToken } });
    if (!response.ok) return onStatus(english ? 'Image could not be deleted.' : 'Gambar tidak dapat dipadam.');
    setImages((current) => current.filter((item) => item.id !== image.id));
    onStatus(english ? 'Image deleted.' : 'Gambar dipadam.');
  };

  return (
    <details className='border-t border-[#17352d]/15 py-4'>
      <summary className='cursor-pointer font-bold'>{english ? 'Image library' : 'Pustaka gambar'} <span className='font-normal text-[#56716b]'>({images.length})</span></summary>
      <div className='mt-3 flex justify-end'>
        <button aria-label={english ? 'Tukar kepada Bahasa Melayu' : 'Switch to English'} className='min-h-10 rounded-full border border-[#17352d]/25 px-4 text-sm font-bold hover:border-[#17352d]' type='button' onClick={() => setLanguage(english ? 'ms' : 'en')}>
          {english ? 'BM' : 'EN'}
        </button>
      </div>
      <p className='mt-3 leading-6 text-[#56716b]'>{english ? 'JPG, PNG, or WebP up to 5 MB. Klini removes metadata and stores images as WebP.' : 'JPG, PNG, atau WebP sehingga 5 MB. Klini membuang metadata dan menyimpan gambar sebagai WebP.'}</p>

      <div className='mt-4 rounded-xl bg-[#e8eee9] p-4 text-sm leading-6'>
        <p className='font-bold'>{english ? 'How to insert an image' : 'Cara masukkan gambar'}</p>
        <ol className='mt-2 list-decimal space-y-2 pl-5 text-[#45645c]'>
          <li><strong>{english ? 'Upload image.' : 'Muat naik gambar.'}</strong></li>
          <li>{english ? <>Click <strong>Insert into HTML</strong>. Klini replaces the first local image such as <code>profile.jpg</code>.</> : <>Tekan <strong>Masuk dalam HTML</strong>. Klini akan menggantikan gambar lokal pertama seperti <code>profile.jpg</code>.</>}</li>
          <li>{english ? <>Check <strong>Live preview</strong>, then publish.</> : <>Semak <strong>Live preview</strong>, kemudian terbitkan.</>}</li>
        </ol>
        <p className='mt-3 text-[#45645c]'>{english ? <>Manual option: click <strong>Copy URL</strong>, then use straight quotes:</> : <>Pilihan manual: tekan <strong>Salin URL</strong>, kemudian guna tanda petik lurus:</>}</p>
        <code className='mt-2 block overflow-x-auto rounded-lg bg-[#10231e] p-3 text-xs text-white'>&lt;img src=&quot;https://klini.cc/media/IMAGE_ID&quot; alt=&quot;Clinic profile&quot;&gt;</code>
        <p className='mt-2 text-[#a63f2b]'>{english ? 'Do not use smart quotes “ ”.' : 'Jangan guna tanda petik melengkung “ ”.'}</p>
      </div>

      <input ref={input} accept='image/jpeg,image/png,image/webp' className='sr-only' type='file' onChange={upload} />
      <button className='mt-4 min-h-11 rounded-full bg-[#17352d] px-4 font-bold text-white disabled:opacity-50' disabled={uploading} type='button' onClick={() => input.current?.click()}>{uploading ? (english ? 'Uploading…' : 'Memuat naik…') : (english ? 'Upload image' : 'Muat naik gambar')}</button>

      {images.length > 0 && (
        <div className='mt-4 grid grid-cols-2 gap-3'>
          {images.map((image) => (
            <article className='overflow-hidden rounded-xl border border-[#17352d]/15 bg-white' key={image.id}>
              <img alt={image.name} className='aspect-square w-full object-cover' loading='lazy' src={image.url} />
              <div className='p-3'>
                <p className='truncate font-bold' title={image.name}>{image.name}</p>
                <p className='mt-1 text-xs text-[#56716b]'>{image.width}×{image.height} · {formatSize(image.size)}</p>
                <div className='mt-3 grid gap-2'>
                  <button className='min-h-10 rounded-lg bg-[#17352d] px-2 font-bold text-white' type='button' onClick={() => onInsert(image)}>{english ? 'Insert into HTML' : 'Masuk dalam HTML'}</button>
                  <button className='min-h-10 rounded-lg border border-[#17352d]/20 px-2 font-bold' type='button' onClick={() => copyUrl(image.url)}>{english ? 'Copy URL' : 'Salin URL'}</button>
                  <button className='min-h-10 px-2 text-[#a63f2b] underline' type='button' onClick={() => remove(image)}>{english ? 'Delete' : 'Padam'}</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </details>
  );
}
