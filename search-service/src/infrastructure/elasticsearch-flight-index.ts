import { Client, errors, estypes } from '@elastic/elasticsearch';
import { FlightSearchIndex } from '../application/ports';
import { AirportDocument, FlightDocument, PriceCalendarDay, SearchCriteria, SearchResult } from '../domain/flight-document';

const FLIGHTS = 'flights';
const AIRPORTS = 'airports';

const airportFields: estypes.MappingTypeMapping['properties'] = {
  code: { type: 'keyword' },
  name: { type: 'text' },
  city: { type: 'text', fields: { keyword: { type: 'keyword' } } },
  country: { type: 'keyword' },
};

const FLIGHTS_MAPPING: estypes.MappingTypeMapping = {
  properties: {
    flightNumber: { type: 'keyword' },
    airlineCode: { type: 'keyword' },
    origin: { properties: airportFields },
    destination: { properties: airportFields },
    departureAt: { type: 'date' },
    arrivalAt: { type: 'date' },
    departureHourUtc: { type: 'integer' },
    durationMinutes: { type: 'integer' },
    status: { type: 'keyword' },
    minPrice: { type: 'integer' },
    currency: { type: 'keyword' },
    cabins: { type: 'object', enabled: false },
    version: { type: 'integer' },
  },
};

const AIRPORTS_MAPPING: estypes.MappingTypeMapping = {
  properties: { ...airportFields, suggest: { type: 'completion' } },
};

const SORT_FIELDS: Record<SearchCriteria['sort'], string> = {
  price: 'minPrice',
  duration: 'durationMinutes',
  departure: 'departureAt',
};

function nextDay(date: string): string {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + 24 * 60 * 60 * 1000).toISOString();
}

export class ElasticsearchFlightIndex implements FlightSearchIndex {
  constructor(private readonly client: Client) {}

  async ensureIndices(): Promise<void> {
    if (!(await this.client.indices.exists({ index: FLIGHTS }))) {
      await this.client.indices.create({ index: FLIGHTS, mappings: FLIGHTS_MAPPING });
    }
    if (!(await this.client.indices.exists({ index: AIRPORTS }))) {
      await this.client.indices.create({ index: AIRPORTS, mappings: AIRPORTS_MAPPING });
    }
  }

  async recreate(): Promise<void> {
    await this.client.indices.delete({ index: [FLIGHTS, AIRPORTS], ignore_unavailable: true });
    await this.ensureIndices();
  }

  async upsertFlight(doc: FlightDocument): Promise<void> {
    try {
      await this.client.index({ index: FLIGHTS, id: doc.id, document: doc, version: doc.version, version_type: 'external_gte' });
    } catch (err) {
      if (err instanceof errors.ResponseError && err.statusCode === 409) return;
      throw err;
    }
  }

  async upsertAirport(a: AirportDocument): Promise<void> {
    await this.client.index({
      index: AIRPORTS,
      id: a.code,
      document: { ...a, suggest: { input: [a.code, a.city, a.name] } },
    });
  }

  private filters(c: Pick<SearchCriteria, 'origin' | 'destination' | 'dateFrom' | 'dateTo'>): estypes.QueryDslQueryContainer[] {
    const filter: estypes.QueryDslQueryContainer[] = [{ term: { status: 'SCHEDULED' } }];
    if (c.origin) filter.push({ term: { 'origin.code': c.origin } });
    if (c.destination) filter.push({ term: { 'destination.code': c.destination } });
    if (c.dateFrom || c.dateTo) {
      filter.push({
        range: {
          departureAt: {
            ...(c.dateFrom ? { gte: `${c.dateFrom}T00:00:00.000Z` } : {}),
            ...(c.dateTo ? { lt: nextDay(c.dateTo) } : {}),
          },
        },
      });
    }
    return filter;
  }

  async search(c: SearchCriteria): Promise<SearchResult> {
    const filter = this.filters(c);
    if (c.priceMin !== undefined || c.priceMax !== undefined) {
      filter.push({ range: { minPrice: { gte: c.priceMin, lte: c.priceMax } } });
    }
    if (c.airlines?.length) filter.push({ terms: { airlineCode: c.airlines } });
    if (c.departureHourFrom !== undefined || c.departureHourTo !== undefined) {
      filter.push({ range: { departureHourUtc: { gte: c.departureHourFrom, lte: c.departureHourTo } } });
    }

    const res = await this.client.search<FlightDocument>({
      index: FLIGHTS,
      query: { bool: { filter } },
      sort: [{ [SORT_FIELDS[c.sort]]: { order: c.order } }, { departureAt: { order: 'asc' } }],
      from: c.offset,
      size: c.limit,
      track_total_hits: true,
      aggs: { airlines: { terms: { field: 'airlineCode', size: 50 } } },
    });

    const total = typeof res.hits.total === 'number' ? res.hits.total : (res.hits.total?.value ?? 0);
    const airlinesAgg = res.aggregations?.airlines as estypes.AggregationsStringTermsAggregate | undefined;
    const buckets = (airlinesAgg?.buckets ?? []) as estypes.AggregationsStringTermsBucket[];
    return {
      total,
      flights: res.hits.hits.map((h) => h._source!),
      airlines: buckets.map((b) => ({ airlineCode: String(b.key), count: b.doc_count })),
    };
  }

  async priceCalendar(c: Pick<SearchCriteria, 'origin' | 'destination' | 'dateFrom' | 'dateTo'>): Promise<PriceCalendarDay[]> {
    const res = await this.client.search({
      index: FLIGHTS,
      size: 0,
      query: { bool: { filter: this.filters(c) } },
      aggs: {
        by_day: {
          date_histogram: { field: 'departureAt', calendar_interval: 'day', min_doc_count: 1, format: 'yyyy-MM-dd' },
          aggs: { min_price: { min: { field: 'minPrice' } } },
        },
      },
    });
    const agg = res.aggregations?.by_day as estypes.AggregationsDateHistogramAggregate | undefined;
    const buckets = (agg?.buckets ?? []) as (estypes.AggregationsDateHistogramBucket & { min_price: estypes.AggregationsMinAggregate })[];
    return buckets.map((b) => ({ date: b.key_as_string!, minPrice: b.min_price.value ?? 0 }));
  }

  async suggestAirports(prefix: string, limit: number): Promise<AirportDocument[]> {
    const res = await this.client.search<AirportDocument & { suggest: unknown }>({
      index: AIRPORTS,
      suggest: {
        airports: {
          prefix,
          completion: { field: 'suggest', size: limit, fuzzy: { fuzziness: 'AUTO' } },
        },
      },
    });
    const suggestion = res.suggest?.airports?.[0];
    const options = (suggestion?.options ?? []) as estypes.SearchCompletionSuggestOption<AirportDocument & { suggest: unknown }>[];
    return options.map((o) => {
      const { suggest: _suggest, ...airport } = o._source!;
      return airport;
    });
  }
}
