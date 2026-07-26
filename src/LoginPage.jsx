import { useState } from 'react';

import Shell from './Shell';

export default function LoginPage({ onLogin }) {
  const [register, setRegister] = useState(new URLSearchParams(location.search).get('mode') === 'register');
  const [status, setStatus] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setStatus('Memproses…');
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/auth/${register ? 'register' : 'login'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(form)) });
    const data = await response.json();
    if (!response.ok) return setStatus(data.msg);
    if (register) { setRegister(false); event.currentTarget.reset(); return setStatus(data.msg); }
    onLogin(data.user);
    location.href = '/dashboard';
  };

  return (
    <Shell>
      <main className='grid min-h-[calc(100vh-161px)] place-items-center px-5 py-16'>
        <div className='w-full max-w-md'>
          <p className='text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>KLINI.CC</p>
          <h1 className='mt-4 font-serif text-5xl tracking-[-.04em]'>{register ? 'Bina page klinik.' : 'Selamat kembali.'}</h1>
          <form className='mt-10 space-y-5' onSubmit={submit}>
            {register && <label className='block'><span className='mb-2 block text-sm font-bold'>Nama</span><input className='field' name='name' minLength='2' required /></label>}
            <label className='block'><span className='mb-2 block text-sm font-bold'>E-mel</span><input className='field' name='email' type='email' required /></label>
            <label className='block'><span className='mb-2 block text-sm font-bold'>Kata laluan</span><input className='field' name='password' type='password' minLength='12' required /><small className='mt-2 block text-[#56716b]'>Minimum 12 aksara.</small></label>
            <button className='min-h-12 w-full rounded-xl bg-[#153c35] font-bold text-white hover:bg-[#24594f]' type='submit'>{register ? 'Daftar percuma' : 'Log masuk'}</button>
            <p className='min-h-6 text-sm text-[#b33f25]' role='status'>{status}</p>
          </form>
          <button className='text-sm font-bold underline underline-offset-4' type='button' onClick={() => { setRegister(!register); setStatus(''); }}>{register ? 'Sudah ada akaun? Log masuk' : 'Belum ada akaun? Daftar'}</button>
        </div>
      </main>
    </Shell>
  );
}
