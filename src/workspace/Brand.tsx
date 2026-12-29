import Image from 'next/image';
export function Brand() {
  return (
    <span className="brand">
      <Image src="/icon.svg" width={35} height={35} unoptimized alt="" />
      Smart Recruiter
    </span>
  );
}
