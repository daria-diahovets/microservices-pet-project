import { EventEnvelope, Logger } from '@pet/common';
import { FlightPayload, toFlightDocument } from '../domain/flight-document';
import { FlightSearchIndex } from './ports';

export class IndexFlight {
  constructor(
    private readonly index: FlightSearchIndex,
    private readonly logger: Logger,
  ) {}

  async handle(envelope: EventEnvelope): Promise<void> {
    await this.indexPayload(envelope.payload as FlightPayload);
    this.logger.info({ type: envelope.type, flightId: envelope.aggregateId }, 'Flight indexed');
  }

  async indexPayload(flight: FlightPayload): Promise<void> {
    await this.index.upsertFlight(toFlightDocument(flight));
    await this.index.upsertAirport(flight.origin);
    await this.index.upsertAirport(flight.destination);
  }
}
