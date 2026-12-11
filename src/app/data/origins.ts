export interface OriginOption {
  code: string;
  name: string;
}

/**
 * Default Vietnam origin hubs surfaced across discovery and filter controls.
 */
export const DEFAULT_ORIGIN_HUBS: ReadonlyArray<OriginOption> = [
  { code: "HAN", name: "Hà Nội" },
  { code: "SGN", name: "TP. Hồ Chí Minh" },
  { code: "DAD", name: "Đà Nẵng" },
  { code: "HPH", name: "Hải Phòng" },
];

/**
 * Extracts and deduplicates unique origin options from tracked routes.
 * REQ-DOM-004, REQ-DOM-001:
 * - Preserves first-seen insertion order and display name.
 * - Defensively normalizes airport codes (trimmed, uppercase).
 * - Fails closed on null, undefined, non-array, or corrupt entries without throwing.
 */
export function uniqueOrigins(
  routes?: ReadonlyArray<{ originCode?: string | null; originName?: string | null }> | null
): OriginOption[] {
  if (!routes || !Array.isArray(routes)) return [];
  const origins = new Map<string, OriginOption>();
  for (const route of routes) {
    if (!route || typeof route !== 'object') continue;
    const code = (route.originCode ?? '').trim().toUpperCase();
    const name = (route.originName ?? '').trim();
    if (!code) continue;
    if (!origins.has(code)) {
      origins.set(code, { code, name: name || code });
    }
  }
  return [...origins.values()];
}

/**
 * Merges default origin hubs with tracked-route origins, deduplicating by
 * normalized IATA code while preserving default hub order and extra tracked origins.
 */
export function mergeOriginOptions(
  routes?: ReadonlyArray<{ originCode?: string | null; originName?: string | null }> | null,
  defaults: ReadonlyArray<OriginOption> = DEFAULT_ORIGIN_HUBS
): OriginOption[] {
  const merged = new Map<string, OriginOption>();

  if (Array.isArray(defaults)) {
    for (const option of defaults) {
      if (!option || typeof option !== 'object') continue;
      const code = (option.code ?? '').trim().toUpperCase();
      if (!code || merged.has(code)) continue;
      const name = (option.name ?? '').trim();
      merged.set(code, { code, name: name || code });
    }
  }

  for (const routeOrigin of uniqueOrigins(routes)) {
    if (!merged.has(routeOrigin.code)) {
      merged.set(routeOrigin.code, routeOrigin);
    }
  }

  return [...merged.values()];
}

/**
 * Formats an origin option as "City (CODE)" without duplicating an existing code suffix.
 */
export function formatOriginLabel(option: OriginOption): string {
  const code = option.code.trim().toUpperCase();
  const name = option.name.trim();
  if (!name || name === code || name.includes(`(${code})`)) {
    return name || code;
  }
  return `${name} (${code})`;
}
