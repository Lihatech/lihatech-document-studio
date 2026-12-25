/** Old saved offers may contain template hints instead of an actual address. */
export function cleanRecipientAddress(value?: string): string {
  return (value || '').split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !/^\[?\s*address\s+line\s*[12]\s*\]?$/i.test(line))
    .join('\n');
}
