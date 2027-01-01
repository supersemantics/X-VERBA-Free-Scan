export const GITHUB = 'https://github.com/supersemantics';
export const CORE = `${GITHUB}/VSL-Core`;
export const CLI = `${GITHUB}/X-verba-CLI`;
export const FREE_SCAN = `${GITHUB}/X-VERBA-Free-Scan`;
export const HOME = 'https://www.supersemantics.org/';
export const CONTACT = 'hello@supersemantics.org';
/** Opens a new message in the visitor's email app. Put a booking page's address here when there is one. */
export const DEMO = `mailto:${CONTACT}?subject=${encodeURIComponent('Request for Demo')}&body=${encodeURIComponent('Hello,\r\n\r\nI would like a 30-minute demo of Super Semantics.\r\n\r\nMy company:\r\nWhat our agents do:\r\nTimes that suit me:\r\n')}`;

export interface Framework {
  name: string;
  /** The languages the scanner reads it in. None yet: an empty list. */
  scans: string[];
  /** Where to learn how to add VSL checks to it, one for each language. */
  guides: { language: string; url: string }[];
}
const framework = (name: string, guides: Record<string, string>, scans: string[] = []): Framework => ({
  name, scans, guides: Object.entries(guides).map(([language, repo]) => ({ language, url: `${GITHUB}/${repo}` })),
});

/** What the scanner reads today. TypeScript includes JavaScript. */
export const READS_TODAY = [
  framework('LangGraph', { Python: 'VSL-Langgraph', TypeScript: 'VSL-Langgraphjs' }, ['Python', 'TypeScript']),
  framework('LangChain', { Python: 'VSL-LangChain', TypeScript: 'VSL-LangChainjs' }, ['Python', 'TypeScript']),
  framework('OpenAI Agents SDK', { Python: 'vsl-openai-agents' }, ['Python']),
  framework('CrewAI', { Python: 'vsl-crewai' }, ['Python']),
  framework('Google ADK', { Python: 'vsl-google-adk' }, ['Python']),
  framework('Microsoft Agent Framework', { Python: 'VSL-Microsoft-agent-framework', '.NET': 'VSL-Microsoft-agent-framework.NET' }, ['Python']),
];

/** VSL works with these, but the scanner can't read them yet. Except for ROS 2, the CLI's report names them too, in the same words. */
export const NOT_READ_YET = [
  framework('Microsoft Agent Governance Toolkit', { Python: 'VSL-agent-governance-toolkit' }),
  framework('AWS Strands', { Python: 'vsl-strands', TypeScript: 'vsl-strandsjs' }),
  framework('AWS Bedrock AgentCore', { Python: 'vsl-agentcore', TypeScript: 'vsl-agentcorejs' }),
  framework('ROS 2 (robots)', { Python: 'VSL-ROS2' }),
];

/** A GitHub issue form with the scan already named. The visitor reads it and decides whether to post it. */
export function mistakeUrl(scan?: { repo_name: string; repo: string; engine_version?: string }): string {
  const title = scan ? `Scan result to check: ${scan.repo_name}` : 'Something to improve';
  const body = scan
    ? `Scanned: ${scan.repo}\nx-verba: ${scan.engine_version ?? 'unknown'}\n\nWhat the report said:\n\nWhat the code really does (file and line help a lot):\n`
    : 'What did you scan, and what should the report have said?\n';
  return `${CLI}/issues/new?${new URLSearchParams({ title, body })}`;
}
