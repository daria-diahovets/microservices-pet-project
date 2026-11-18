import { Client } from '@elastic/elasticsearch';
import { createLogger } from '@pet/common';
import { IndexFlight } from '../application/index-flight';
import { ReindexAll } from '../application/reindex-all';
import { loadConfig } from './config';
import { ElasticsearchFlightIndex } from './elasticsearch-flight-index';
import { HttpFlightSource } from './http-flight-source';

async function seed(): Promise<void> {
  const logger = createLogger('search-service-seed');
  const config = loadConfig();
  const index = new ElasticsearchFlightIndex(new Client({ node: config.ELASTICSEARCH_URL }));
  const reindex = new ReindexAll(index, new HttpFlightSource(config.FLIGHT_SERVICE_URL), new IndexFlight(index, logger), logger);
  await reindex.execute();
}

seed().catch((err) => {
  console.error('Seed failed', err);
  process.exit(1);
});
