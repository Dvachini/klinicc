import { useState } from 'react';
import Shell from './Shell';

export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState(new URLSearchParams(location.search).get('mode') === 'register' ? 'register' : 'login');
  const [challenge, setChallenge] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');

  const submit = async (event) => {
    event.preventDefault(); setStatus('Memproses…');
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const endpoint = mode === 'verify-login' ? 'verify-login' : mode === 'verify-email' ? 'verify-email' : mode;
    if (mode === 'verify-login') body.challenge = challenge;
    if (mode === 'verify-email') body.email = email;
    const response = await fetch(`/api/auth/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) return setStatus(data.msg);
    if (mode === 'register') { if (data.verifyEmail) { setEmail(body.email); setMode('verify-email'); } else setMode('login'); return setStatus(data.msg); }
    if (mode === 'verify-email') { setMode('login'); return setStatus(data.msg); }
    if (mode === 'login' && !data.user) { setChallenge(data.challenge); setMode('verify-login'); return setStatus(data.method === 'totp' ? 'Masukkan kod authenticator.' : 'Masukkan OTP e-mel.'); }
    onLogin(data.user); location.href = '/dashboard';
  };

  const verify = mode.startsWith('verify-');
  return <Shell><main className='grid min-h-[calc(100vh-161px)] place-items-center px-5 py-16'><div className='w-full max-w-md'>
    <p className='text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>KLINI.CC · Secure access</p>
    <h1 className='mt-4 font-serif text-5xl tracking-[-.04em]'>{verify ? 'Sahkan identiti.' : mode === 'register' ? 'Daftar akaun.' : 'Selamat kembali.'}</h1>
    <form className='mt-10 space-y-5' onSubmit={submit}>
      {mode === 'register' && <label className='block'><span className='mb-2 block font-bold'>Nama</span><input className='field' name='name' minLength='2' required /></label>}
      {!verify && <label className='block'><span className='mb-2 block font-bold'>E-mel</span><input className='field' name='email' type='email' required /></label>}
      {!verify && <label className='block'><span className='mb-2 block font-bold'>Kata laluan</span><input className='field' name='password' type='password' minLength='12' maxLength='128' required /><small>12–128 aksara.</small></label>}
      {verify && <label className='block'><span className='mb-2 block font-bold'>Kod 6 digit</span><input autoComplete='one-time-code' className='field' inputMode='numeric' maxLength='6' name='code' pattern='[0-9]{6}' required /></label>}
      <button className='min-h-12 w-full rounded-xl bg-[#153c35] font-bold text-white' type='submit'>{verify ? 'Sahkan' : mode === 'register' ? 'Daftar' : 'Teruskan'}</button>
      <p className='min-h-6 text-sm text-[#b33f25]' role='status'>{status}</p>
    </form>
    {!verify && <button className='text-sm font-bold underline' type='button' onClick={() => setMode(mode === 'register' ? 'login' : 'register')}>{mode === 'register' ? 'Sudah ada akaun?' : 'Daftar akaun baru'}</button>}
  </div></main></Shell>;
}
