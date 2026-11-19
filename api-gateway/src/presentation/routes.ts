export type Access = 'public' | 'user' | 'admin';
export type ServiceName = 'auth' | 'flight' | 'inventory' | 'search' | 'booking' | 'payment';

export interface Route {
  prefix: string;
  service: ServiceName;
  access: Access;
}

export const ROUTES: Route[] = [
  { prefix: '/auth', service: 'auth', access: 'public' },
  { prefix: '/admin/flights', service: 'flight', access: 'admin' },
  { prefix: '/admin/search', service: 'search', access: 'admin' },
  { prefix: '/admin/bookings', service: 'booking', access: 'admin' },
  { prefix: '/admin/payments', service: 'payment', access: 'admin' },
  { prefix: '/airports', service: 'flight', access: 'public' },
  { prefix: '/flights', service: 'flight', access: 'public' },
  { prefix: '/search', service: 'search', access: 'public' },
  { prefix: '/inventory', service: 'inventory', access: 'public' },
  { prefix: '/bookings', service: 'booking', access: 'user' },
  { prefix: '/payments', service: 'payment', access: 'user' },
  { prefix: '/webhooks/psp', service: 'payment', access: 'public' },
  { prefix: '/mock-psp', service: 'payment', access: 'public' },
];

export function findRoute(path: string): Route | undefined {
  return ROUTES.find((r) => path === r.prefix || path.startsWith(r.prefix + '/'));
}
