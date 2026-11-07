export const SEED_AIRPORTS = [
  { code: 'LHR', name: 'Heathrow', city: 'London', country: 'United Kingdom', timezone: 'Europe/London' },
  { code: 'LGW', name: 'Gatwick', city: 'London', country: 'United Kingdom', timezone: 'Europe/London' },
  { code: 'EDI', name: 'Edinburgh', city: 'Edinburgh', country: 'United Kingdom', timezone: 'Europe/London' },
  { code: 'DUB', name: 'Dublin', city: 'Dublin', country: 'Ireland', timezone: 'Europe/Dublin' },
  { code: 'CDG', name: 'Charles de Gaulle', city: 'Paris', country: 'France', timezone: 'Europe/Paris' },
  { code: 'ORY', name: 'Orly', city: 'Paris', country: 'France', timezone: 'Europe/Paris' },
  { code: 'NCE', name: "Cote d'Azur", city: 'Nice', country: 'France', timezone: 'Europe/Paris' },
  { code: 'FRA', name: 'Frankfurt', city: 'Frankfurt', country: 'Germany', timezone: 'Europe/Berlin' },
  { code: 'MUC', name: 'Munich', city: 'Munich', country: 'Germany', timezone: 'Europe/Berlin' },
  { code: 'BER', name: 'Berlin Brandenburg', city: 'Berlin', country: 'Germany', timezone: 'Europe/Berlin' },
  { code: 'AMS', name: 'Schiphol', city: 'Amsterdam', country: 'Netherlands', timezone: 'Europe/Amsterdam' },
  { code: 'BRU', name: 'Brussels', city: 'Brussels', country: 'Belgium', timezone: 'Europe/Brussels' },
  { code: 'ZRH', name: 'Zurich', city: 'Zurich', country: 'Switzerland', timezone: 'Europe/Zurich' },
  { code: 'GVA', name: 'Geneva', city: 'Geneva', country: 'Switzerland', timezone: 'Europe/Zurich' },
  { code: 'VIE', name: 'Vienna', city: 'Vienna', country: 'Austria', timezone: 'Europe/Vienna' },
  { code: 'PRG', name: 'Vaclav Havel', city: 'Prague', country: 'Czechia', timezone: 'Europe/Prague' },
  { code: 'WAW', name: 'Chopin', city: 'Warsaw', country: 'Poland', timezone: 'Europe/Warsaw' },
  { code: 'KRK', name: 'John Paul II', city: 'Krakow', country: 'Poland', timezone: 'Europe/Warsaw' },
  { code: 'BUD', name: 'Ferenc Liszt', city: 'Budapest', country: 'Hungary', timezone: 'Europe/Budapest' },
  { code: 'MAD', name: 'Adolfo Suarez Madrid-Barajas', city: 'Madrid', country: 'Spain', timezone: 'Europe/Madrid' },
  { code: 'BCN', name: 'Barcelona-El Prat', city: 'Barcelona', country: 'Spain', timezone: 'Europe/Madrid' },
  { code: 'LIS', name: 'Humberto Delgado', city: 'Lisbon', country: 'Portugal', timezone: 'Europe/Lisbon' },
  { code: 'OPO', name: 'Francisco Sa Carneiro', city: 'Porto', country: 'Portugal', timezone: 'Europe/Lisbon' },
  { code: 'FCO', name: 'Fiumicino', city: 'Rome', country: 'Italy', timezone: 'Europe/Rome' },
  { code: 'MXP', name: 'Malpensa', city: 'Milan', country: 'Italy', timezone: 'Europe/Rome' },
  { code: 'ATH', name: 'Athens International', city: 'Athens', country: 'Greece', timezone: 'Europe/Athens' },
  { code: 'CPH', name: 'Copenhagen', city: 'Copenhagen', country: 'Denmark', timezone: 'Europe/Copenhagen' },
  { code: 'ARN', name: 'Arlanda', city: 'Stockholm', country: 'Sweden', timezone: 'Europe/Stockholm' },
  { code: 'OSL', name: 'Gardermoen', city: 'Oslo', country: 'Norway', timezone: 'Europe/Oslo' },
  { code: 'HEL', name: 'Helsinki-Vantaa', city: 'Helsinki', country: 'Finland', timezone: 'Europe/Helsinki' },
];

export interface SeedRoute {
  origin: string;
  destination: string;
  flightNumber: string;
  departureHourUtc: number;
  durationMinutes: number;
}

export const SEED_ROUTES: SeedRoute[] = [
  { origin: 'LHR', destination: 'CDG', flightNumber: 'BA0304', departureHourUtc: 6, durationMinutes: 75 },
  { origin: 'LHR', destination: 'FRA', flightNumber: 'BA0902', departureHourUtc: 7, durationMinutes: 95 },
  { origin: 'LHR', destination: 'MAD', flightNumber: 'BA0456', departureHourUtc: 8, durationMinutes: 140 },
  { origin: 'LHR', destination: 'DUB', flightNumber: 'EI0155', departureHourUtc: 9, durationMinutes: 80 },
  { origin: 'CDG', destination: 'FCO', flightNumber: 'AF1004', departureHourUtc: 10, durationMinutes: 125 },
  { origin: 'ORY', destination: 'BCN', flightNumber: 'VY8001', departureHourUtc: 11, durationMinutes: 100 },
  { origin: 'FRA', destination: 'VIE', flightNumber: 'LH1232', departureHourUtc: 5, durationMinutes: 85 },
  { origin: 'FRA', destination: 'ATH', flightNumber: 'LH1284', departureHourUtc: 12, durationMinutes: 185 },
  { origin: 'MUC', destination: 'LIS', flightNumber: 'LH1790', departureHourUtc: 6, durationMinutes: 200 },
  { origin: 'AMS', destination: 'CPH', flightNumber: 'KL1125', departureHourUtc: 13, durationMinutes: 85 },
  { origin: 'AMS', destination: 'OSL', flightNumber: 'KL1143', departureHourUtc: 14, durationMinutes: 105 },
  { origin: 'ZRH', destination: 'BRU', flightNumber: 'LX0786', departureHourUtc: 8, durationMinutes: 80 },
  { origin: 'VIE', destination: 'PRG', flightNumber: 'OS0701', departureHourUtc: 9, durationMinutes: 55 },
  { origin: 'ARN', destination: 'HEL', flightNumber: 'SK1706', departureHourUtc: 10, durationMinutes: 60 },
  { origin: 'MAD', destination: 'OPO', flightNumber: 'IB3096', departureHourUtc: 11, durationMinutes: 70 },
  { origin: 'FCO', destination: 'MXP', flightNumber: 'AZ2032', departureHourUtc: 12, durationMinutes: 70 },
  { origin: 'BER', destination: 'WAW', flightNumber: 'LO0380', departureHourUtc: 13, durationMinutes: 80 },
  { origin: 'BUD', destination: 'KRK', flightNumber: 'W62301', departureHourUtc: 14, durationMinutes: 65 },
  { origin: 'GVA', destination: 'NCE', flightNumber: 'U21401', departureHourUtc: 15, durationMinutes: 55 },
  { origin: 'LGW', destination: 'EDI', flightNumber: 'U20802', departureHourUtc: 16, durationMinutes: 85 },
];

export const HOT_ROUTE: SeedRoute = {
  origin: 'LHR',
  destination: 'CDG',
  flightNumber: 'BA0001',
  departureHourUtc: 4,
  durationMinutes: 75,
};
