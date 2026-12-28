export const GITHUB = 'https://github.com/supersemantics';
export const CORE = `${GITHUB}/VSL-Core`;
export const CLI = `${GITHUB}/X-verba-CLI`;
export const FREE_SCAN = `${GITHUB}/X-VERBA-Free-Scan`;
export const CONTACT = 'hello@supersemantics.org';

/** What the scanner reads today, and the VSL adapter for each. */
export const READS_TODAY = [
  { name: 'LangGraph', url: `${GITHUB}/VSL-Langgraph` },
  { name: 'LangChain', url: `${GITHUB}/VSL-LangChain` },
  { name: 'OpenAI Agents SDK', url: `${GITHUB}/vsl-openai-agents` },
  { name: 'CrewAI', url: `${GITHUB}/vsl-crewai` },
];

/** Has a VSL adapter, but the scanner can't read it yet. */
export const NOT_READ_YET = [
  { name: 'Google ADK', url: `${GITHUB}/vsl-google-adk` },
  { name: 'Microsoft Agent Framework', url: `${GITHUB}/VSL-Microsoft-agent-framework` },
  { name: 'Microsoft Agent Governance Toolkit', url: `${GITHUB}/VSL-agent-governance-toolkit` },
  { name: 'AWS Strands', url: `${GITHUB}/vsl-strands` },
  { name: 'AWS AgentCore', url: `${GITHUB}/vsl-agentcore` },
];

/** A GitHub issue form with the scan already named. The visitor reads it and decides whether to post it. */
export function mistakeUrl(scan?: { repo_name: string; repo: string; engine_version?: string }): string {
  const title = scan ? `Scan result to check: ${scan.repo_name}` : 'Something to improve';
  const body = scan
    ? `Scanned: ${scan.repo}\nx-verba: ${scan.engine_version ?? 'unknown'}\n\nWhat the report said:\n\nWhat the code really does (file and line help a lot):\n`
    : 'What did you scan, and what should the report have said?\n';
  return `${CLI}/issues/new?${new URLSearchParams({ title, body })}`;
}
