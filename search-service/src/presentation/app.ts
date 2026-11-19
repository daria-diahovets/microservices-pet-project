import express, { Express, Request, Response } from 'express';
import { errorHandler, Logger, notFoundHandler, requireRole, requireUser } from '@pet/common';
import { ReindexAll } from '../application/reindex-all';
import { SearchQueries } from '../application/search-queries';
import { calendarSchema, searchFlightsSchema, suggestSchema } from './search.schemas';

export class SearchController {
  constructor(
    private readonly queries: SearchQueries,
    private readonly reindexAll: ReindexAll,
  ) {}

  flights = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.queries.searchFlights(searchFlightsSchema.parse(req.query)));
  };

  calendar = async (req: Request, res: Response): Promise<void> => {
    res.json({ days: await this.queries.priceCalendar(calendarSchema.parse(req.query)) });
  };

  suggestAirports = async (req: Request, res: Response): Promise<void> => {
    const { q, limit } = suggestSchema.parse(req.query);
    res.json({ airports: await this.queries.suggestAirports(q, limit) });
  };

  reindex = async (_req: Request, res: Response): Promise<void> => {
    res.json(await this.reindexAll.execute());
  };
}

export function createApp(logger: Logger, controller: SearchController): Express {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'search-service' });
  });

  app.get('/search/flights', controller.flights);
  app.get('/search/calendar', controller.calendar);
  app.get('/search/airports/suggest', controller.suggestAirports);
  app.post('/admin/search/reindex', requireUser, requireRole('ADMIN'), controller.reindex);

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
