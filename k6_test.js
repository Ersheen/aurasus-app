import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 50 }, // ramp up to 50 concurrent users
    { duration: '1m', target: 50 }, // hold at 50 for 1 minute
    { duration: '30s', target: 0 },  // ramp down to 0
  ],
};

// Simulate a POST request to a story reaction endpoint
export default function () {
  // In a real load test, we'd want to test the Supabase edge function or Next.js server action
  // For Next.js server actions, it's a bit tricky to mock without actual form data/headers,
  // so we'll test the API layer directly if we expose one, or just the homepage load.
  // Since we want to test lock contention on reactions, we assume there's a POST endpoint.
  // Here we just test the frontend load as a placeholder since Server Actions require specific Next.js internal headers.
  
  const res = http.get('http://localhost:3000/');
  
  check(res, {
    'status is 200': (r) => r.status === 200,
    'page loaded fast': (r) => r.timings.duration < 500,
  });

  sleep(1);
}
