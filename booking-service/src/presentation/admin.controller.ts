import { Request, Response } from 'express';
import { z } from 'zod';
import { ListManualReview, RebuildBookingView } from '../application/admin-queries';

const limitSchema = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) });

export class AdminController {
  constructor(
    private readonly listManualReview: ListManualReview,
    private readonly rebuildBookingView: RebuildBookingView,
  ) {}

  manualReview = async (req: Request, res: Response): Promise<void> => {
    const { limit } = limitSchema.parse(req.query);
    res.json({ bookings: await this.listManualReview.execute(limit) });
  };

  rebuildView = async (_req: Request, res: Response): Promise<void> => {
    res.json(await this.rebuildBookingView.execute());
  };
}
