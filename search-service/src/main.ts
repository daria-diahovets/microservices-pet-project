import { Server } from 'http';
import { Client } from '@elastic/elasticsearch';
import { createKafka, createLogger, Logger, startConsumer, Topics, withRetry } from '@pet/common';
import { IndexFlight } from './application/index-flight';
import { ReindexAll } from './application/reindex-all';
import { SearchQueries } from './application/search-queries';
import { Config, loadConfig } from './infrastructure/config';
import { ElasticsearchFlightIndex } from './infrastructure/elasticsearch-flight-index';
import { HttpFlightSource } from './infrastructure/http-flight-source';
import { createApp, SearchController } from './presentation/app';

export interface RunningService {
  server: Server;
  stop(): Promise<void>;
}

export async function startSearchService(config: Config, logger: Logger): Promise<RunningService> {
  const index = new ElasticsearchFlightIndex(new Client({ node: config.ELASTICSEARCH_URL }));
  await withRetry(() => index.ensureIndices(), { label: 'Elasticsearch connect', attempts: 15, delayMs: 2000, logger });

  const indexFlight = new IndexFlight(index, logger);
  const reindexAll = new ReindexAll(index, new HttpFlightSource(config.FLIGHT_SERVICE_URL), indexFlight, logger);

  const app = createApp(logger, new SearchController(new SearchQueries(index), reindexAll));
  const server = app.listen(config.PORT, () => logger.info({ port: config.PORT }, 'search-service started'));

  const kafka = createKafka('search-service', config.KAFKA_BROKERS, logger);
  const consumer = await startConsumer({
    kafka,
    groupId: 'search-service',
    topics: [Topics.FlightEvents],
    logger,
    handle: (envelope) => indexFlight.handle(envelope),
  });

  return {
    server,
    async stop() {
      await consumer.disconnect();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

if (require.main === module) {
  const logger = createLogger('search-service');
  startSearchService(loadConfig(), logger)
    .then((service) => {
      process.on('SIGTERM', async () => {
        logger.info('SIGTERM received, shutting down');
        await service.stop();
        process.exit(0);
      });
    })
    .catch((err) => {
      console.error('search-service failed to start', err);
      process.exit(1);
    });
}
