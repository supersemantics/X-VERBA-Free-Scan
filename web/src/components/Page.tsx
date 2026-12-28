import type { ReactNode } from 'react';

export default function Page({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-white">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-soft">{intro}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}
