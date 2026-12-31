// The report `x-verba scan --format json` writes (report_version 4), and the
// envelope the API puts around it.

export type Group =
  | 'changes_something' | 'runs_code' | 'hands_over' | 'asks_a_person' | 'only_calls_ai' | 'only_reads' | 'you_decide';

export type CheckKind =
  | 'person_approves' | 'framework_guardrail' | 'vsl_gate' | 'own_rule' | 'cannot_match' | 'not_recognised';

export interface Action {
  name: string;
  plain: string;
  group: Group;
  why: string;
  location: string;
  check: { kind: CheckKind; note: string };
}

export interface AiCall {
  name: string;
  plain: string;
  location: string;
  role: 'decides' | 'output' | 'unsure';
  what: string;
  models: string[];
}

export interface Report {
  report_version: string;
  project: { name: string; frameworks: string[]; /** Such as "Python and TypeScript". */ language: string; files_read: number };
  overview: Record<Group, number> & {
    headline: string;
    /** The same words the CLI's report uses. */
    found: string;
    ai_model_in_words: string;
    ai_calls_in_words: string;
    question: string;
    ai_models: { name: string; made_by: string; runs: string; can_be_changed_by_a_setting: boolean }[];
    actions: number;
    that_matter: number;
    that_matter_with_a_check_we_recognised: number;
    pauses_we_could_not_match: boolean;
    ai_calls: number;
    ai_calls_that_decide: number;
    ai_calls_that_only_write: number;
  };
  findings: {
    actions: Action[];
    ai_calls: AiCall[];
    vsl: { construct: string; name: string; does: string; location: string; used: boolean }[];
  };
  how_to_fix: {
    decide_first: { question: string; detail: string }[];
    links: { name: string; url: string; what: string }[];
    contact: string;
    first_check?: { action: string; construct: string; where: string; language: 'python' | 'typescript'; install: string; example: string };
  };
  /** One refund agent with and without VSL, saved from a real run. The same in every report. */
  see_vsl_work: {
    rule: string;
    vsl_core_version: string;
    link: string;
    cases: {
      title: string;
      story: string;
      call: { customer: string; order_id: string; amount: number };
      without_vsl: { paid: number };
      with_vsl: { paid: number; message: string; enforcement: string; record_intact: boolean };
    }[];
  };
  limits: string;
  notes: string[];
}

export interface ScanResult {
  scan_id: string;
  repo: string;
  repo_name: string;
  branch?: string;
  subdir?: string;
  commit?: string;
  source_base: string;
  scan_date: string;
  scan_duration_ms: number;
  engine_version?: string;
  app_version: string;
  report: Report;
}

export type ExportFormat = 'md' | 'json' | 'yaml' | 'toml';

/** One scan of an example. An unfinished one has only a date. */
export interface HistoryEntry {
  date: string;
  by: 'us' | 'visitor';
  finished: boolean;
  /** Only while the server still has the report. */
  scan_id?: string;
  commit?: string;
  engine_version?: string;
  actions?: number;
  that_matter?: number;
  recognised?: number;
}

export interface Example {
  slug: string;
  title: string;
  blurb: string;
  repo: string;
  frameworks: string[];
  /** Such as "Python and TypeScript". */
  language: string;
  scan_id: string;
  actions: number;
  that_matter: number;
  recognised: number;
  /** It pauses for a person, but we couldn't tell which actions that covers. */
  pauses: boolean;
  /** Newest first. */
  history: HistoryEntry[];
}
