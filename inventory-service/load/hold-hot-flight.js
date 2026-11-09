//   docker run --rm -i --network microservices-pet-project-main_default -v "$PWD/inventory-service/load:/scripts" \
import http from 'k6/http';
import { Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://inventory-service:3003';
const FLIGHT_ID = __ENV.FLIGHT_ID;

const held = new Counter('holds_ok');
const soldOut = new Counter('holds_rejected');
const overloaded = new Counter('holds_overloaded');
const other = new Counter('holds_other');

export const options = {
  scenarios: {
    sale: { executor: 'shared-iterations', vus: 200, iterations: 20000, maxDuration: '5m' },
  },
  thresholds: { holds_ok: ['count==180'], holds_other: ['count==0'] },
};

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export default function () {
  const res = http.post(`${BASE_URL}/internal/flights/${FLIGHT_ID}/holds`, JSON.stringify({ bookingId: uuid(), fareClass: 'ECONOMY' }), {
    headers: { 'Content-Type': 'application/json' },
    responseCallback: http.expectedStatuses(201, 409, 503),
  });
  if (res.status === 201) held.add(1);
  else if (res.status === 409) soldOut.add(1);
  else if (res.status === 503) overloaded.add(1);
  else other.add(1);
}
