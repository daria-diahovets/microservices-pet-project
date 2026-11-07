import { Router } from 'express';
import { requireRole, requireUser } from '@pet/common';
import { FlightController } from '../flight.controller';

export function flightRoutes(controller: FlightController): Router {
  const router = Router();

  router.get('/airports', controller.listAirports);
  router.get('/flights', controller.listFlights);
  router.get('/flights/:id', controller.getFlight);

  const admin = [requireUser, requireRole('ADMIN')];
  router.post('/admin/flights', ...admin, controller.createFlight);
  router.patch('/admin/flights/:id', ...admin, controller.updateFlight);
  router.post('/admin/flights/:id/cancel', ...admin, controller.cancelFlight);

  return router;
}
