import { Request, Response } from 'express';
import { CancelFlight } from '../application/cancel-flight';
import { CreateFlight } from '../application/create-flight';
import { GetFlight } from '../application/get-flight';
import { ListAirports } from '../application/list-airports';
import { ListFlights } from '../application/list-flights';
import { UpdateFlight } from '../application/update-flight';
import { createFlightSchema, flightIdSchema, listFlightsSchema, updateFlightSchema } from './flight.schemas';

export interface FlightUseCases {
  createFlight: CreateFlight;
  updateFlight: UpdateFlight;
  cancelFlight: CancelFlight;
  getFlight: GetFlight;
  listFlights: ListFlights;
  listAirports: ListAirports;
}

export class FlightController {
  constructor(private readonly useCases: FlightUseCases) {}

  listAirports = async (_req: Request, res: Response): Promise<void> => {
    res.json({ airports: await this.useCases.listAirports.execute() });
  };

  listFlights = async (req: Request, res: Response): Promise<void> => {
    const { limit, offset } = listFlightsSchema.parse(req.query);
    res.json({ flights: await this.useCases.listFlights.execute(limit, offset), limit, offset });
  };

  getFlight = async (req: Request, res: Response): Promise<void> => {
    const { id } = flightIdSchema.parse(req.params);
    res.json({ flight: await this.useCases.getFlight.execute(id) });
  };

  createFlight = async (req: Request, res: Response): Promise<void> => {
    const input = createFlightSchema.parse(req.body);
    res.status(201).json({ flight: await this.useCases.createFlight.execute(input) });
  };

  updateFlight = async (req: Request, res: Response): Promise<void> => {
    const { id } = flightIdSchema.parse(req.params);
    const input = updateFlightSchema.parse(req.body);
    res.json({ flight: await this.useCases.updateFlight.execute(id, input) });
  };

  cancelFlight = async (req: Request, res: Response): Promise<void> => {
    const { id } = flightIdSchema.parse(req.params);
    res.json({ flight: await this.useCases.cancelFlight.execute(id) });
  };
}
