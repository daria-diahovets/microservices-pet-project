import { Request, Response } from 'express';
import { getUser, UnauthorizedError } from '@pet/common';
import { GetPaymentByBooking } from '../application/get-payment';
import { HandlePspWebhook } from '../application/handle-psp-webhook';
import { FakePspProvider } from '../infrastructure/psp/fake-psp-provider';
import { MockPspSimulator } from '../infrastructure/psp/mock-psp-simulator';
import { isValidSignature } from '../infrastructure/psp/webhook-signature';
import { bookingIdParams, outageSchema, simulateSchema, webhookSchema } from './payment.schemas';

export type RequestWithRawBody = Request & { rawBody?: Buffer };

export class PaymentController {
  constructor(
    private readonly handleWebhook: HandlePspWebhook,
    private readonly getPayment: GetPaymentByBooking,
    private readonly webhookSecret: string,
    private readonly psp: FakePspProvider,
    private readonly simulator: MockPspSimulator,
  ) {}

  webhook = async (req: RequestWithRawBody, res: Response): Promise<void> => {
    if (!req.rawBody || !isValidSignature(req.rawBody, req.header('X-Psp-Signature'), this.webhookSecret)) {
      throw new UnauthorizedError('Invalid webhook signature');
    }
    const event = webhookSchema.parse(req.body);
    const result = await this.handleWebhook.execute(event);
    res.json({ result });
  };

  byBooking = async (req: Request, res: Response): Promise<void> => {
    const { bookingId } = bookingIdParams.parse(req.params);
    res.json({ payment: await this.getPayment.execute(getUser(res).userId, bookingId) });
  };

  simulate = async (req: Request, res: Response): Promise<void> => {
    const params = simulateSchema.parse(req.body);
    res.status(202).json(await this.simulator.simulate(params));
  };

  outage = async (req: Request, res: Response): Promise<void> => {
    const { enabled } = outageSchema.parse(req.body);
    this.psp.setOutage(enabled);
    res.json({ outage: this.psp.isOutage() });
  };
}
