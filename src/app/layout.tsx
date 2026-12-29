import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import { Providers } from '@/workspace/Providers';

export const metadata: Metadata = {
  title: 'Smart Recruiter',
  description: 'Organize roles, review résumé evidence and plan interviews.',
  robots: { index: false, follow: false },
};

const themeScript = `try{var v=localStorage.getItem('color-scheme');var m=document.querySelector('meta[name="color-scheme"]');if(m&&(v==='light'||v==='dark'))m.content=v;}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
