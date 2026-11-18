import { FlightPayload } from '../domain/flight-document';
import { FlightSource } from '../application/ports';

export class HttpFlightSource implements FlightSource {
  constructor(
    private readonly baseUrl: string,
    private readonly pageSize = 100,
  ) {}

  async fetchAll(): Promise<FlightPayload[]> {
    const all: FlightPayload[] = [];
    for (let offset = 0; ; offset += this.pageSize) {
      const res = await fetch(`${this.baseUrl}/flights?limit=${this.pageSize}&offset=${offset}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`flight-service responded ${res.status}`);
      const { flights } = (await res.json()) as { flights: FlightPayload[] };
      all.push(...flights);
      if (flights.length < this.pageSize) return all;
    }
  }
}
