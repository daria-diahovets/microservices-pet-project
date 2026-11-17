import { AlternativeFlights } from '../application/ports';

interface SearchResponse {
  flights: { id: string; flightNumber: string; departureAt: string; minPrice: number; currency: string }[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class HttpAlternativeFlights implements AlternativeFlights {
  constructor(
    private readonly searchUrl: string,
    private readonly timeoutMs = 2000,
  ) {}

  async find(origin: string, destination: string, around: Date, excludeFlightId: string): Promise<string[]> {
    const from = new Date(Math.max(around.getTime(), Date.now())).toISOString().slice(0, 10);
    const to = new Date(around.getTime() + 3 * DAY_MS).toISOString().slice(0, 10);
    const url = `${this.searchUrl}/search/flights?origin=${origin}&destination=${destination}&dateFrom=${from}&dateTo=${to}&sort=departure&limit=4`;

    const res = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
    if (!res.ok) throw new Error(`search-service responded ${res.status}`);
    const { flights } = (await res.json()) as SearchResponse;
    return flights
      .filter((f) => f.id !== excludeFlightId)
      .slice(0, 3)
      .map((f) => `${f.flightNumber} ${f.departureAt.slice(0, 16).replace('T', ' ')} UTC from ${(f.minPrice / 100).toFixed(0)} ${f.currency}`);
  }
}
