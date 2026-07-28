import { appUrl } from './domain';

export default function Shell({ children, user }) {
  return (
    <div className='min-h-screen bg-[#f7f5ef] text-[#153c35]'>
      <header className='mx-auto flex h-20 max-w-7xl items-center justify-between px-5 md:px-8'>
        <a className='font-serif text-2xl font-bold tracking-[-0.04em]' href='/'>KLINI.CC</a>
        <nav aria-label='Primary' className='flex items-center gap-2 text-sm font-semibold md:gap-6'>
          <a className='rounded-full border border-[#153c35]/20 px-4 py-2.5 hover:border-[#153c35]' href={appUrl(user ? '/dashboard' : '/login')}>{user ? 'Dashboard' : 'Log masuk'}</a>
        </nav>
      </header>
      {children}
      <footer className='border-t border-[#153c35]/15 px-5 py-8 text-sm text-[#56716b]'>
        <div className='mx-auto flex max-w-7xl flex-wrap justify-between gap-4'><strong className='text-[#153c35]'>KLINI.CC</strong><span>Page klinik yang mudah, kemas, dan pantas.</span></div>
      </footer>
    </div>
  );
}
