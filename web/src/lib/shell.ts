import { createContext, useContext } from 'react';
import type { ScanResult } from '../types';

export const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'found', label: 'What we found' },
  { key: 'fix', label: 'How to fix it' },
  { key: 'vsl', label: 'See VSL work' },
] as const;
export type Tab = (typeof TABS)[number]['key'];

export const tabUrl = (scanId: string, tab: Tab) => `/results/${scanId}${tab === 'overview' ? '' : `?tab=${tab}`}`;
export const tabFrom = (params: URLSearchParams): Tab => TABS.find((t) => t.key === params.get('tab'))?.key ?? 'overview';

/** What a page tells the frame around it: which report is open, and where its top-bar buttons go. */
export const Shell = createContext<{ setReport: (scan: ScanResult | null) => void; actions: HTMLElement | null }>({ setReport: () => {}, actions: null });
export const useShell = () => useContext(Shell);
