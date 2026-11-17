import { Notification } from '../domain/notification';

export interface NotificationRepository {
  create(notification: Notification): Promise<void>;
}

export interface EmailSender {
  send(notification: Notification): Promise<void>;
}

export interface AlternativeFlights {
  find(origin: string, destination: string, around: Date, excludeFlightId: string): Promise<string[]>;
}

export interface UnitOfWork {
  runOnce(messageId: string, messageType: string, work: (repos: { notifications: NotificationRepository }) => Promise<void>): Promise<boolean>;
}
