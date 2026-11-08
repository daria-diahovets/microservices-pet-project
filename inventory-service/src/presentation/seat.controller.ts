import { Request, Response } from 'express';
import { GetSeatMap } from '../application/get-seat-map';
import { SeatCommands } from '../application/seat-commands';
import { bookingBody, flightIdParams, holdBody, seatParams } from './seat.schemas';

export class SeatController {
  constructor(
    private readonly getSeatMap: GetSeatMap,
    private readonly seatCommands: SeatCommands,
  ) {}

  seatMap = async (req: Request, res: Response): Promise<void> => {
    const { flightId } = flightIdParams.parse(req.params);
    res.json(await this.getSeatMap.execute(flightId));
  };

  hold = async (req: Request, res: Response): Promise<void> => {
    const { flightId } = flightIdParams.parse(req.params);
    const body = holdBody.parse(req.body);
    const result = await this.seatCommands.hold({ flightId, ...body });
    if (result?.ok) {
      res.status(201).json({ seat: { seatNo: result.seat.seatNo, fareClass: result.seat.fareClass, holdExpiresAt: result.seat.holdExpiresAt } });
    } else {
      res.status(409).json({ error: { code: 'SEAT_NOT_HELD', message: result?.reason } });
    }
  };

  confirm = async (req: Request, res: Response): Promise<void> => {
    const { flightId, seatNo } = seatParams.parse(req.params);
    const { bookingId } = bookingBody.parse(req.body);
    const ok = await this.seatCommands.confirm({ flightId, seatNo: seatNo.toUpperCase(), bookingId });
    res.status(ok ? 200 : 409).json({ confirmed: ok });
  };

  release = async (req: Request, res: Response): Promise<void> => {
    const { flightId, seatNo } = seatParams.parse(req.params);
    const { bookingId } = bookingBody.parse(req.body);
    const ok = await this.seatCommands.release({ flightId, seatNo: seatNo.toUpperCase(), bookingId });
    res.json({ released: ok });
  };
}
