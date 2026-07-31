import { useEffect, useState } from 'react';

export default function AdminPage({ user }) {
  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState('');
  const [savingId, setSavingId] = useState(null);

  const load = () => fetch('/api/admin/users').then((response) => response.json()).then((data) => setUsers(data.users || []));
  useEffect(() => { load(); }, []);

  const decide = async (id, decision) => {
    setSavingId(id);
    setStatus('Menyimpan…');
    const response = await fetch(`/api/admin/users/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': user.csrfToken }, body: JSON.stringify({ status: decision }) });
    const data = await response.json();
    setStatus(response.ok ? 'Keputusan disimpan.' : data.msg);
    if (response.ok) await load();
    setSavingId(null);
  };

  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': user.csrfToken } }); location.href = '/'; };

  return (
    <main className='min-h-screen bg-[#f7f5ef] px-5 py-8 text-[#153c35] md:px-8'>
      <header className='mx-auto flex max-w-6xl items-center justify-between border-b border-[#153c35]/15 pb-6'>
        <div><a className='font-serif text-2xl font-bold' href='/dashboard'>KLINI.CC</a><p className='mt-1 text-sm text-[#56716b]'>Admin · {user.name}</p></div>
        <button className='font-bold underline' type='button' onClick={logout}>Keluar</button>
      </header>
      <section className='mx-auto max-w-6xl py-12'>
        <p className='text-xs font-bold uppercase tracking-[.2em] text-[#d05a3a]'>Kelulusan akaun</p>
        <h1 className='mt-4 font-serif text-5xl tracking-[-.04em]'>Semak pengguna.</h1>
        <p className='mt-3 text-[#56716b]' role='status'>{status}</p>
        <div className='mt-10 overflow-x-auto border-y border-[#153c35]/20'>
          <table className='w-full min-w-[680px] text-left'>
            <thead className='text-xs uppercase tracking-[.12em] text-[#56716b]'><tr><th className='py-4'>Nama</th><th>E-mel</th><th>Status</th><th className='text-right'>Tindakan</th></tr></thead>
            <tbody>
              {users.map((account) => (
                <tr className='border-t border-[#153c35]/12' key={account._id}>
                  <td className='py-5 font-bold'>{account.name}</td>
                  <td>{account.email}</td>
                  <td>{account.status === 'approved' ? 'Diluluskan' : account.status === 'rejected' ? 'Ditolak' : 'Menunggu'}</td>
                  <td>
                    <div className='flex justify-end gap-2'>
                      {account.status === 'pending' && (
                        <>
                          <button className='rounded-full border border-[#153c35]/25 px-4 py-2 font-bold disabled:opacity-50' disabled={savingId === account._id} type='button' onClick={() => decide(account._id, 'rejected')}>Tolak</button>
                          <button className='rounded-full bg-[#153c35] px-4 py-2 font-bold text-white disabled:opacity-50' disabled={savingId === account._id} type='button' onClick={() => decide(account._id, 'approved')}>{savingId === account._id ? 'Menyimpan…' : 'Luluskan'}</button>
                        </>
                      )}
                      {account.status === 'approved' && <span className='rounded-full bg-[#dce9e5] px-4 py-2 font-bold text-[#24594f]'>Selesai</span>}
                      {account.status === 'rejected' && <button className='rounded-full border border-[#153c35]/25 px-4 py-2 font-bold disabled:opacity-50' disabled={savingId === account._id} type='button' onClick={() => decide(account._id, 'approved')}>Luluskan semula</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!users.length && <p className='border-t border-[#153c35]/12 py-10 text-center text-[#56716b]'>Belum ada permohonan.</p>}
        </div>
      </section>
    </main>
  );
}
