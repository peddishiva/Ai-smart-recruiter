import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { currentUser } from '@/server/auth';
import { AuthForm } from '@/workspace/Account';
import { Brand } from '@/workspace/Brand';
import { LoginVisual } from '@/workspace/LoginVisual';
import { ThemeQuickToggle } from '@/workspace/theme';

export default async function Login() {
  if (await currentUser()) redirect('/');
  return (
    <main className="grid min-h-dvh bg-surface lg:grid-cols-2">
      <section className="flex flex-col gap-8 px-6 py-6 sm:px-12 lg:px-[10%] lg:py-9">
        <div className="flex items-center justify-between gap-4">
          <Brand />
          <ThemeQuickToggle compact />
        </div>
        <div className="mx-auto flex w-full max-w-[388px] flex-1 items-center py-6">
          <AuthForm registration={process.env.RECRUITER_REGISTRATION !== 'closed'} />
        </div>
        <p className="flex items-center justify-center gap-2 text-[12px] text-ink-muted">
          <ShieldCheck size={14} className="text-accent-text" />
          Private workspace · Local résumé processing
        </p>
      </section>
      <LoginVisual />
    </main>
  );
}
