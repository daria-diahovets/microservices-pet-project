import { BookingListItem, UnitOfWork } from './ports';

export class ListMyBookings {
  constructor(private readonly uow: UnitOfWork) {}

  execute(userId: string, limit: number, offset: number): Promise<BookingListItem[]> {
    return this.uow.run(({ views }) => views.findByUser(userId, limit, offset));
  }
}
