'use client';
import type { ReactNode } from 'react';
import { MotionProvider } from './motion';

export function Providers({ children }: { children: ReactNode }) {
  return <MotionProvider>{children}</MotionProvider>;
}
