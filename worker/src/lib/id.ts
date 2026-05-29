export function createId(prefix = ''): string {
  const id = crypto.randomUUID();
  return prefix ? `${prefix}_${id.replace(/-/g, '').slice(0, 12)}` : id;
}
