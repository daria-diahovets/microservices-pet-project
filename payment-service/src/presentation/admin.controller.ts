import { Request, Response } from 'express';
import { DeadLetterQueue } from '../application/ports';
import { ResilientPaymentProvider } from '../infrastructure/psp/resilient-payment-provider';

export class AdminController {
  constructor(
    private readonly dlq: DeadLetterQueue,
    private readonly psp: ResilientPaymentProvider,
  ) {}

  replayDlq = async (_req: Request, res: Response): Promise<void> => {
    res.json({ replayed: await this.dlq.replay() });
  };

  circuit = async (_req: Request, res: Response): Promise<void> => {
    res.json({ psp: this.psp.circuitState() });
  };
}
