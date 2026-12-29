import Image from 'next/image';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <Image
        src="/icon.svg"
        width={compact ? 30 : 32}
        height={compact ? 30 : 32}
        unoptimized
        alt=""
        className="shrink-0 rounded-[9px] shadow-[0_2px_6px_rgba(0,94,83,0.22)]"
      />
      {!compact && <span className="truncate">Smart Recruiter</span>}
    </span>
  );
}
