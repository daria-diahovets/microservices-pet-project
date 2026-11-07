import { OutboxMessage, Topics } from '@pet/common';
import { FlightView } from './flight-view';

export type FlightEventType = 'FlightCreated' | 'FlightUpdated' | 'FlightCancelled';

export function flightEvent(eventType: FlightEventType, view: FlightView): OutboxMessage {
  return {
    aggregateType: 'Flight',
    aggregateId: view.id,
    eventType,
    topic: Topics.FlightEvents,
    payload: view,
  };
}
