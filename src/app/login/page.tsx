import { redirect } from 'next/navigation';
import { currentUser } from '@/server/auth';
import { AuthForm } from '@/workspace/Account';
import { Brand } from '@/workspace/Brand';
import { ShieldCheck } from 'lucide-react';

export default async function Login() {
  if (await currentUser()) redirect('/');
  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-2">
      <section className="flex flex-col gap-8 px-6 py-7 sm:px-12 lg:px-[10%] lg:py-10">
        <Brand />
        <div className="mx-auto flex w-full max-w-[396px] flex-1 items-center py-8">
          <AuthForm registration={process.env.RECRUITER_REGISTRATION !== 'closed'} />
        </div>
        <p className="flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck size={15} /> Private workspace · Local résumé processing
        </p>
      </section>
      <aside
        className="relative m-4 ml-0 hidden flex-col items-center justify-center overflow-hidden rounded-[26px] bg-[#082f2c] p-12 text-white lg:flex"
        style={{ backgroundImage: 'radial-gradient(ellipse at 54% 34%, #16685c 0, transparent 65%)' }}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#79c6b5 1px,transparent 1px)',
            backgroundSize: '23px 23px',
            maskImage: 'linear-gradient(to bottom,black,transparent 85%)',
          }}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 540 372"
          className="relative mb-6 max-h-[45vh] w-full max-w-[590px]"
        >
          <defs>
            <linearGradient id="doc" x2="0.8" y2="1">
              <stop stopColor="#fff" />
              <stop offset="1" stopColor="#ccf2e4" />
            </linearGradient>
            <linearGradient id="rim" x2="0" y2="1">
              <stop stopColor="#cbffdf" />
              <stop offset="1" stopColor="#38c69d" />
            </linearGradient>
            <filter id="shadow" x="-50%" y="-50%" width="200%" height="220%">
              <feDropShadow dx="0" dy="16" stdDeviation="15" floodColor="#03241f" floodOpacity=".32" />
            </filter>
          </defs>
          {[135, 183, 224].map((radius) => (
            <circle
              key={radius}
              cx={270}
              cy={192}
              r={radius}
              fill="none"
              stroke="#b3f9e3"
              strokeOpacity=".14"
              strokeDasharray={radius === 183 ? '6 7' : ''}
            />
          ))}
          {[-21, 21, 0].map((angle, i) => (
            <g
              key={angle}
              filter="url(#shadow)"
              transform={
                'translate(' +
                angle * 4.3 +
                ' ' +
                (i === 2 ? -9 : 30) +
                ') rotate(' +
                angle +
                ' 270 187)'
              }
            >
              <rect
                x="172"
                y="62"
                width="196"
                height="250"
                rx="20"
                fill={i === 2 ? 'url(#doc)' : i === 0 ? '#4d9e8b' : '#78c6af'}
                stroke="#d2ffea"
                strokeOpacity=".7"
              />
              <circle cx="221" cy="118" r="28" fill="#168674" opacity=".3" />
              <circle cx="221" cy="111" r="9" fill="#168674" />
              <path d="M204 134q17-27 34 0q-17 15-34 0" fill="#168674" />
              <path
                d="M263 107h74M263 125h48M198 171h137M198 192h109M198 213h135M198 234h112"
                stroke="#22675e"
                strokeWidth="8"
                opacity=".35"
                strokeLinecap="round"
              />
              <rect x="194" y="263" width="55" height="21" rx="10" fill="#28b48d" opacity=".55" />
              <rect x="255" y="263" width="70" height="21" rx="10" fill="#28b48d" opacity=".35" />
            </g>
          ))}
          <g filter="url(#shadow)">
            <path d="m382 262 54 52" stroke="#10997e" strokeWidth="27" strokeLinecap="round" />
            <path d="m382 258 54 52" stroke="url(#rim)" strokeWidth="24" strokeLinecap="round" />
            <circle cx="337" cy="216" r="69" fill="#0b7764" stroke="url(#rim)" strokeWidth="12" />
            <path
              d="m309 216 18 17 39-40"
              fill="none"
              stroke="#b6ffcc"
              strokeWidth="11"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <path
            d="m400 27 7 20 19 7-19 7-7 20-7-20-19-7 19-7ZM96 94l5 12 12 5-12 5-5 12-5-12-12-5 12-5Z"
            fill="#acffd8"
          />
        </svg>
        <div className="relative max-w-[430px] text-center">
          <h2 className="text-[34px] leading-[1.14] font-semibold tracking-[-.045em] text-balance">
            See the evidence behind every match.
          </h2>
          <p className="mx-auto mt-4 max-w-[366px] text-base leading-relaxed text-teal-100">
            Review résumés side by side, keep track of decisions and plan your next interview.
          </p>
        </div>
      </aside>
    </main>
  );
}
