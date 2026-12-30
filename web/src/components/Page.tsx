import type { ReactNode } from 'react';

export default function Page({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div>
      <h1 className="text-3xl font-medium leading-tight tracking-[-0.035em] text-white md:text-[2.75rem]">{title}</h1>
      <p className="mt-4 max-w-2xl text-base text-soft">{intro}</p>
      <div className="mt-10">{children}</div>
    </div>
  );
}
