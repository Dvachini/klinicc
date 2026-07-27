import { useEffect, useRef, useState } from 'react';

const formatSize = (bytes) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function ImageLibrary({ onInsert, onStatus }) {
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const input = useRef(null);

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
    onStatus('Memproses gambar…');
    const body = new FormData();
    body.append('image', file);
    const response = await fetch('/api/images', { method: 'POST', body });
    const data = await response.json();
    setUploading(false);
    event.target.value = '';
    if (!response.ok) return onStatus(data.msg);
    setImages((current) => [data.image, ...current]);
    onStatus('Gambar dimuat naik dan dibersihkan.');
  };

  const copyUrl = async (url) => {
    const fullUrl = `${location.origin}${url}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      onStatus('URL gambar disalin.');
    } catch {
      onStatus(fullUrl);
    }
  };

  const remove = async (image) => {
    if (!window.confirm(`Padam ${image.name}? HTML yang menggunakan gambar ini akan rosak.`)) return;
    const response = await fetch(`/api/images/${image.id}`, { method: 'DELETE' });
    if (!response.ok) return onStatus('Gambar tidak dapat dipadam.');
    setImages((current) => current.filter((item) => item.id !== image.id));
    onStatus('Gambar dipadam.');
  };

  return (
    <details className='border-t border-[#17352d]/15 py-4'>
      <summary className='cursor-pointer font-bold'>Pustaka gambar <span className='font-normal text-[#56716b]'>({images.length})</span></summary>
      <p className='mt-3 leading-6 text-[#56716b]'>JPG, PNG, atau WebP sehingga 5 MB. Klini buang metadata, kecilkan saiz, dan simpan sebagai WebP.</p>
      <input ref={input} accept='image/jpeg,image/png,image/webp' className='sr-only' type='file' onChange={upload} />
      <button className='mt-3 min-h-11 rounded-full bg-[#17352d] px-4 font-bold text-white disabled:opacity-50' disabled={uploading} type='button' onClick={() => input.current?.click()}>{uploading ? 'Memuat naik…' : 'Muat naik gambar'}</button>

      {images.length > 0 && (
        <div className='mt-4 grid grid-cols-2 gap-3'>
          {images.map((image) => (
            <article className='overflow-hidden rounded-xl border border-[#17352d]/15 bg-white' key={image.id}>
              <img alt={image.name} className='aspect-square w-full object-cover' loading='lazy' src={image.url} />
              <div className='p-3'>
                <p className='truncate font-bold' title={image.name}>{image.name}</p>
                <p className='mt-1 text-xs text-[#56716b]'>{image.width}×{image.height} · {formatSize(image.size)}</p>
                <div className='mt-3 grid gap-2'>
                  <button className='min-h-10 rounded-lg bg-[#17352d] px-2 font-bold text-white' type='button' onClick={() => onInsert(image)}>Masuk dalam HTML</button>
                  <button className='min-h-10 rounded-lg border border-[#17352d]/20 px-2 font-bold' type='button' onClick={() => copyUrl(image.url)}>Salin URL</button>
                  <button className='min-h-10 px-2 text-[#a63f2b] underline' type='button' onClick={() => remove(image)}>Padam</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </details>
  );
}
