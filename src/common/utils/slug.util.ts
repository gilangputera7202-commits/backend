export function slugifyText(input: string): string {
  const base = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);

  return base || `item-${Date.now()}`;
}

export function uniqueSlug(input: string): string {
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${slugifyText(input)}-${suffix}`;
}
