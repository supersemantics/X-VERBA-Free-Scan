// Real scans of public example agents, for the home page cards. The full
// reports are in api/data/featured-scans.json. Refresh both with
// `node api/scripts/refresh-featured.mjs` against a running API.
import data from './featuredScans.json';

export interface FeaturedScan {
  slug: string;
  title: string;
  blurb: string;
  scan_id: string;
  frameworks: string[];
  actions: number;
  that_matter: number;
  recognised: number;
}

export const FEATURED_SCANS: FeaturedScan[] = data;
