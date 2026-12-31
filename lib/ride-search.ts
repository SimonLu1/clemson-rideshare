// Fares are stored in PostgreSQL integer cents. Parse decimal digits directly
// so a limit like $10.29 never loses a cent to floating-point rounding.
export function parseMaxPrice(raw?: string | null): number | undefined {
  if (!raw) return undefined;
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(raw.trim().replace(/^\./, "0."));
  if (!match) return undefined;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents <= 2_147_483_647 ? cents : undefined;
}

export type RideSearchParams = Record<string, string | string[] | undefined>;

export interface RideSearchFilters {
  destination?: string;
  date?: string;
  maxPriceCents?: number;
  lowestPriceFirst?: boolean;
}

function validDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const midnight = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(midnight.getTime())) return undefined;
  return midnight.toISOString().slice(0, 10) === value ? value : undefined;
}

export function readRideSearch(params: RideSearchParams): RideSearchFilters {
  // Match URLSearchParams.get when a shared URL repeats a field.
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

  return {
    destination: first(params.destination)?.trim() || undefined,
    date: validDate(first(params.date)),
    maxPriceCents: parseMaxPrice(first(params.maxPrice)),
    lowestPriceFirst: first(params.sort) === "price",
  };
}

export function rideSearchHref(filters: RideSearchFilters) {
  const params = new URLSearchParams();
  if (filters.destination?.trim()) params.set("destination", filters.destination.trim());
  if (filters.date) params.set("date", filters.date);
  if (filters.maxPriceCents !== undefined) {
    params.set("maxPrice", (filters.maxPriceCents / 100).toFixed(2));
  }
  if (filters.lowestPriceFirst) params.set("sort", "price");
  return params.size ? `/rides?${params}` : "/rides";
}
