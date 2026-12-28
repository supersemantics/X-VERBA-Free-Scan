/** A "path/file.py:12" from the report, as a link to that line on GitHub. */
export function sourceUrl(location: string, base: string): string {
  const at = location.lastIndexOf(':');
  const file = at > 0 ? location.slice(0, at) : location;
  const line = at > 0 ? location.slice(at + 1) : '';
  return `${base}/${file.split('/').map(encodeURIComponent).join('/')}${/^\d+$/.test(line) ? `#L${line}` : ''}`;
}
