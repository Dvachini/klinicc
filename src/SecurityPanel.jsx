import { useState } from 'react';
import { api } from './api';

export default function SecurityPanel({ user }) {
  const [setup, setSetup] = useState(null);
  const [status, setStatus] = useState('');
  const begin = async () => { try { setSetup(await api('/api/auth/totp/setup', { method: 'POST' }, user.csrfToken)); } catch (error) { setStatus(error.message); } };
  const enable = async (event) => { event.preventDefault(); try { const data = await api('/api/auth/totp/enable', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }, user.csrfToken); setStatus(data.msg); setSetup(null); } catch (error) { setStatus(error.message); } };
  return <details className='mt-8 border-t border-[#17352d]/15 pt-5'><summary className='cursor-pointer font-bold'>Keselamatan akaun · {user.totpEnabled ? 'TOTP aktif' : 'Aktifkan TOTP'}</summary><p className='mt-3 text-sm text-[#56716b]'>TOTP guna authenticator app. OTP e-mel digunakan sebelum TOTP diaktifkan.</p>{!user.totpEnabled && !setup && <button className='mt-4 rounded-full border px-4 py-2 font-bold' type='button' onClick={begin}>Mula setup TOTP</button>}{setup && <form className='mt-4 space-y-3' onSubmit={enable}><p className='break-all rounded-xl bg-white p-3 font-mono text-sm'>{setup.secret}</p><label className='block'><span className='mb-2 block font-bold'>Kod authenticator</span><input autoComplete='one-time-code' className='field' inputMode='numeric' maxLength='6' name='code' pattern='[0-9]{6}' required /></label><button className='rounded-xl bg-[#17352d] px-5 py-3 font-bold text-white'>Sahkan dan aktifkan</button></form>}<p className='mt-3 text-sm text-[#b33f25]' role='status'>{status}</p></details>;
}
