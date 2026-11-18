import { Logger } from '@pet/common';
import { IndexFlight } from './index-flight';
import { FlightSearchIndex, FlightSource } from './ports';

export class ReindexAll {
  constructor(
    private readonly index: FlightSearchIndex,
    private readonly source: FlightSource,
    private readonly indexFlight: IndexFlight,
    private readonly logger: Logger,
  ) {}

  async execute(): Promise<{ indexed: number }> {
    await this.index.recreate();
    const flights = await this.source.fetchAll();
    for (const flight of flights) await this.indexFlight.indexPayload(flight);
    this.logger.info({ indexed: flights.length }, 'Reindex finished');
    return { indexed: flights.length };
  }
}
