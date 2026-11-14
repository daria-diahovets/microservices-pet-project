import { FlightCatalog, FlightInfo } from '../../application/ports';

interface FlightResponse {
  flight: {
    id: string;
    flightNumber: string;
    origin: { code: string };
    destination: { code: string };
    departureAt: string;
    status: 'SCHEDULED' | 'CANCELLED';
    cabins: { fareClass: string }[];
  };
}

export class HttpFlightCatalog implements FlightCatalog {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs = 2000,
  ) {}

  async getFlight(flightId: string): Promise<FlightInfo | null> {
    const res = await fetch(`${this.baseUrl}/flights/${flightId}`, { signal: AbortSignal.timeout(this.timeoutMs) });
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) throw new Error(`flight-service responded ${res.status}`);

    const { flight } = (await res.json()) as FlightResponse;
    return {
      flightId: flight.id,
      flightNumber: flight.flightNumber,
      origin: flight.origin.code,
      destination: flight.destination.code,
      departureAt: new Date(flight.departureAt),
      status: flight.status,
      fareClasses: flight.cabins.map((c) => c.fareClass),
    };
  }
}
