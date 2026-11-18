export interface AirportDocument {
  code: string;
  name: string;
  city: string;
  country: string;
}

export interface FlightDocument {
  id: string;
  flightNumber: string;
  airlineCode: string;
  origin: AirportDocument;
  destination: AirportDocument;
  departureAt: string;
  arrivalAt: string;
  departureHourUtc: number;
  durationMinutes: number;
  status: 'SCHEDULED' | 'CANCELLED';
  minPrice: number;
  currency: string;
  cabins: { fareClass: string; price: number; seatCount: number }[];
  version: number;
}

export interface FlightPayload {
  id: string;
  flightNumber: string;
  airlineCode: string;
  origin: AirportDocument;
  destination: AirportDocument;
  departureAt: string;
  arrivalAt: string;
  durationMinutes: number;
  status: 'SCHEDULED' | 'CANCELLED';
  cabins: { fareClass: string; seatCount: number; price: { amount: number; currency: string } }[];
  version: number;
}

export function toFlightDocument(f: FlightPayload): FlightDocument {
  const prices = f.cabins.map((c) => c.price.amount);
  const pick = (a: AirportDocument): AirportDocument => ({ code: a.code, name: a.name, city: a.city, country: a.country });
  return {
    id: f.id,
    flightNumber: f.flightNumber,
    airlineCode: f.airlineCode,
    origin: pick(f.origin),
    destination: pick(f.destination),
    departureAt: f.departureAt,
    arrivalAt: f.arrivalAt,
    departureHourUtc: new Date(f.departureAt).getUTCHours(),
    durationMinutes: f.durationMinutes,
    status: f.status,
    minPrice: Math.min(...prices),
    currency: f.cabins[0]?.price.currency ?? 'USD',
    cabins: f.cabins.map((c) => ({ fareClass: c.fareClass, price: c.price.amount, seatCount: c.seatCount })),
    version: f.version,
  };
}

export interface SearchCriteria {
  origin?: string;
  destination?: string;
  dateFrom?: string;
  dateTo?: string;
  priceMin?: number;
  priceMax?: number;
  airlines?: string[];
  departureHourFrom?: number;
  departureHourTo?: number;
  sort: 'price' | 'duration' | 'departure';
  order: 'asc' | 'desc';
  limit: number;
  offset: number;
}

export interface SearchResult {
  total: number;
  flights: FlightDocument[];
  airlines: { airlineCode: string; count: number }[];
}

export interface PriceCalendarDay {
  date: string;
  minPrice: number;
}
