import { IataCode } from './iata-code';

export interface Airport {
  code: IataCode;
  name: string;
  city: string;
  country: string;
  timezone: string;
}
