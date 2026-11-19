import { AirportDocument, PriceCalendarDay, SearchCriteria, SearchResult } from '../domain/flight-document';
import { FlightSearchIndex } from './ports';

export class SearchQueries {
  constructor(private readonly index: FlightSearchIndex) {}

  searchFlights(criteria: SearchCriteria): Promise<SearchResult> {
    return this.index.search(criteria);
  }

  priceCalendar(criteria: Pick<SearchCriteria, 'origin' | 'destination' | 'dateFrom' | 'dateTo'>): Promise<PriceCalendarDay[]> {
    return this.index.priceCalendar(criteria);
  }

  suggestAirports(prefix: string, limit: number): Promise<AirportDocument[]> {
    return this.index.suggestAirports(prefix, limit);
  }
}
