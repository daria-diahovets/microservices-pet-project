import { AirportDocument, FlightDocument, FlightPayload, PriceCalendarDay, SearchCriteria, SearchResult } from '../domain/flight-document';

export interface FlightSearchIndex {
  recreate(): Promise<void>;
  upsertFlight(doc: FlightDocument): Promise<void>;
  upsertAirport(doc: AirportDocument): Promise<void>;
  search(criteria: SearchCriteria): Promise<SearchResult>;
  priceCalendar(criteria: Pick<SearchCriteria, 'origin' | 'destination' | 'dateFrom' | 'dateTo'>): Promise<PriceCalendarDay[]>;
  suggestAirports(prefix: string, limit: number): Promise<AirportDocument[]>;
}

export interface FlightSource {
  fetchAll(): Promise<FlightPayload[]>;
}
