import { randomUUID } from 'crypto';
import { AddressInfo } from 'net';
import { Kafka, logLevel, Producer } from 'kafkajs';
import { StartedTestContainer } from 'testcontainers';
import { createEnvelope, createLogger, Topics } from '@pet/common';
import { startElasticsearch, startKafka, waitFor } from '@pet/testing';
import { loadConfig } from '../src/infrastructure/config';
import { RunningService, startSearchService } from '../src/main';

describe('search indexing', () => {
  let elastic: StartedTestContainer;
  let kafka: StartedTestContainer;
  let service: RunningService;
  let producer: Producer;
  let baseUrl: string;

  beforeAll(async () => {
    process.env.LOG_LEVEL = 'warn';
    const [es, started] = await Promise.all([startElasticsearch(), startKafka(Object.values(Topics))]);
    elastic = es.container;
    kafka = started.container;

    const config = loadConfig({ PORT: '0', ELASTICSEARCH_URL: es.url, KAFKA_BROKERS: started.brokers.join(','), FLIGHT_SERVICE_URL: 'http://localhost:1' });
    service = await startSearchService(config, createLogger('search-test'));
    baseUrl = `http://localhost:${(service.server.address() as AddressInfo).port}`;

    producer = new Kafka({ clientId: 'test', brokers: started.brokers, logLevel: logLevel.NOTHING }).producer();
    await producer.connect();
  });

  afterAll(async () => {
    await producer?.disconnect();
    await service?.stop();
    await kafka?.stop();
    await elastic?.stop();
  });

  function flight(version: number, priceAmount: number, status = 'SCHEDULED') {
    return {
      id: flightId,
      flightNumber: 'BA0430',
      airlineCode: 'BA',
      origin: { code: 'LHR', name: 'Heathrow', city: 'London', country: 'United Kingdom', timezone: 'Europe/London' },
      destination: { code: 'AMS', name: 'Schiphol', city: 'Amsterdam', country: 'Netherlands', timezone: 'Europe/Amsterdam' },
      departureAt: '2026-12-10T08:00:00.000Z',
      arrivalAt: '2026-12-10T12:00:00.000Z',
      durationMinutes: 240,
      status,
      cabins: [{ fareClass: 'ECONOMY', firstRow: 1, lastRow: 30, seatLetters: 'ABCDEF', seatCount: 180, price: { amount: priceAmount, currency: 'USD' } }],
      amenities: { baggageKg: 23, carryOnKg: 10, mealIncluded: true, wifi: true },
      version,
    };
  }
  const flightId = randomUUID();

  async function publish(type: string, payload: object) {
    const envelope = createEnvelope({ type, aggregateId: flightId, payload });
    await producer.send({ topic: Topics.FlightEvents, messages: [{ key: flightId, value: JSON.stringify(envelope) }] });
  }

  async function search(query: string) {
    const res = await fetch(`${baseUrl}/search/flights?${query}`);
    return (await res.json()) as { total: number; flights: { id: string; minPrice: number }[]; airlines: { airlineCode: string; count: number }[] };
  }

  it('finds a flight after FlightCreated, sees updates and ignores events that come out of order', async () => {
    await publish('FlightCreated', flight(1, 18000));
    const found = await waitFor(async () => {
      const result = await search('origin=LHR&destination=AMS&date=2026-12-10');
      return result.total === 1 ? result : null;
    });
    expect(found.flights[0].id).toBe(flightId);
    expect(found.airlines).toEqual([{ airlineCode: 'BA', count: 1 }]);

    await publish('FlightUpdated', flight(2, 15000));
    await waitFor(async () => (await search('origin=LHR&priceMax=16000')).total === 1);
    await publish('FlightCreated', flight(1, 18000));
    await new Promise((resolve) => setTimeout(resolve, 2000));
    expect((await search('origin=LHR&destination=AMS')).flights[0].minPrice).toBe(15000);

    await publish('FlightCancelled', flight(3, 15000, 'CANCELLED'));
    await waitFor(async () => (await search('origin=LHR&destination=AMS')).total === 0);
  });

  it('suggests airports by prefix with a typo', async () => {
    const res = await fetch(`${baseUrl}/search/airports/suggest?q=amsterdom`);
    const { airports } = (await res.json()) as { airports: { code: string }[] };
    expect(airports.map((a) => a.code)).toContain('AMS');
  });
});
