import { createDataSource } from './data-source';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set');
}

export default createDataSource(process.env.DATABASE_URL);
