// Smoke test for borrow requests, fines flow, spaces and bookings.
// Usage (from api/, with the API running):  node scripts/verify-v2.mjs
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

let passed = 0;
let failed = 0;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, json };
}

function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`PASS  ${name}`); }
  else { failed++; console.log(`FAIL  ${name} ${detail}`); }
}

try {
  const lib = await call('POST', '/auth/login', { body: { email: 'librarian@library.test', password: 'Librarian123!' } });
  const pat = await call('POST', '/auth/login', { body: { email: 'patron@library.test', password: 'Patron123!' } });
  const L = lib.json?.access_token;
  const P = pat.json?.access_token;
  check('Logged in as librarian and patron', !!L && !!P, `librarian ${lib.status}, patron ${pat.status}`);

  // ---------- Borrow requests ----------
  const catalog = await call('GET', '/books?limit=3');
  const [idA, idB] = (catalog.json?.data ?? []).map((b) => b.id);

  const noAuth = await call('POST', '/borrow-requests', { body: { bookIds: [idA] } });
  check('POST /borrow-requests without token returns 401', noAuth.status === 401, `got ${noAuth.status}`);

  const empty = await call('POST', '/borrow-requests', { token: P, body: { bookIds: [] } });
  check('POST /borrow-requests with empty list returns 400', empty.status === 400, `got ${empty.status}`);

  const missing = await call('POST', '/borrow-requests', { token: P, body: { bookIds: [999999] } });
  check('POST /borrow-requests with unknown book returns 404', missing.status === 404, `got ${missing.status}`);

  const created = await call('POST', '/borrow-requests', { token: P, body: { bookIds: [idA, idB] } });
  check('Patron creates one request per book (201, 2 PENDING)', created.status === 201 && created.json?.length === 2 && created.json.every((r) => r.status === 'PENDING'), `got ${created.status} ${JSON.stringify(created.json)}`);
  const [reqA, reqB] = created.json ?? [];

  const dup = await call('POST', '/borrow-requests', { token: P, body: { bookIds: [idA] } });
  check('Duplicate open request returns 409', dup.status === 409, `got ${dup.status}`);

  const mine = await call('GET', '/borrow-requests/mine', { token: P });
  check('GET /borrow-requests/mine returns the patron\'s requests', mine.status === 200 && mine.json?.some((r) => r.id === reqA?.id), `got ${mine.status}`);

  const patList = await call('GET', '/borrow-requests', { token: P });
  check('Patron cannot list all requests (403)', patList.status === 403, `got ${patList.status}`);

  const patPatch = await call('PATCH', `/borrow-requests/${reqA?.id}`, { token: P, body: { status: 'APPROVED' } });
  check('Patron cannot update a request (403)', patPatch.status === 403, `got ${patPatch.status}`);

  const libList = await call('GET', '/borrow-requests?status=PENDING', { token: L });
  check('Librarian lists PENDING requests (200)', libList.status === 200 && libList.json?.some((r) => r.id === reqA?.id), `got ${libList.status}`);

  const badFilter = await call('GET', '/borrow-requests?status=NOPE', { token: L });
  check('Invalid status filter returns 400', badFilter.status === 400, `got ${badFilter.status}`);

  const skip = await call('PATCH', `/borrow-requests/${reqA?.id}`, { token: L, body: { status: 'RETURNED' } });
  check('Cannot return a PENDING request (400)', skip.status === 400, `got ${skip.status}`);

  const approved = await call('PATCH', `/borrow-requests/${reqA?.id}`, { token: L, body: { status: 'APPROVED' } });
  check('Librarian approves: status APPROVED and dueDate set', approved.status === 200 && approved.json?.status === 'APPROVED' && !!approved.json?.dueDate, `got ${approved.status} ${JSON.stringify(approved.json)}`);

  const returned = await call('PATCH', `/borrow-requests/${reqA?.id}`, { token: L, body: { status: 'RETURNED' } });
  check('Returned on time: RETURNED, returnedAt set, fine is 0', returned.status === 200 && returned.json?.status === 'RETURNED' && !!returned.json?.returnedAt && Number(returned.json?.fineAmount) === 0, `got ${returned.status} ${JSON.stringify(returned.json)}`);

  const rejected = await call('PATCH', `/borrow-requests/${reqB?.id}`, { token: L, body: { status: 'REJECTED' } });
  check('Librarian rejects the other request', rejected.status === 200 && rejected.json?.status === 'REJECTED', `got ${rejected.status}`);

  // ---------- Spaces and bookings ----------
  const spaces = await call('GET', '/spaces');
  check('GET /spaces returns the seeded spaces', spaces.status === 200 && spaces.json?.length >= 2, `got ${spaces.status}. Did you run the seed after migrating?`);
  const [s1, s2] = (spaces.json ?? []).map((s) => s.id);

  // Far-future day (random, so reruns do not collide); times are minutes after 10:00 UTC
  const base = new Date();
  base.setUTCDate(base.getUTCDate() + 300 + Math.floor(Math.random() * 400));
  base.setUTCHours(10, 0, 0, 0);
  const at = (min) => new Date(base.getTime() + min * 60000).toISOString();

  const first = await call('POST', '/bookings', { token: P, body: { spaceId: s1, startTime: at(0), endTime: at(60) } });
  check('Create booking returns 201', first.status === 201 && first.json?.status === 'CONFIRMED', `got ${first.status} ${JSON.stringify(first.json)}`);

  const overlap = await call('POST', '/bookings', { token: L, body: { spaceId: s1, startTime: at(30), endTime: at(90) } });
  check('Overlapping booking returns 409', overlap.status === 409, `got ${overlap.status}`);

  const adjacent = await call('POST', '/bookings', { token: L, body: { spaceId: s1, startTime: at(60), endTime: at(120) } });
  check('Back-to-back booking (touching, not overlapping) returns 201', adjacent.status === 201, `got ${adjacent.status}`);

  const otherSpace = await call('POST', '/bookings', { token: L, body: { spaceId: s2, startTime: at(0), endTime: at(60) } });
  check('Same time in a different space returns 201', otherSpace.status === 201, `got ${otherSpace.status}`);

  const past = await call('POST', '/bookings', { token: P, body: { spaceId: s1, startTime: new Date(Date.now() - 3600000).toISOString(), endTime: new Date(Date.now() + 3600000).toISOString() } });
  check('Booking that starts in the past returns 400', past.status === 400, `got ${past.status}`);

  const backwards = await call('POST', '/bookings', { token: P, body: { spaceId: s1, startTime: at(60), endTime: at(0) } });
  check('End before start returns 400', backwards.status === 400, `got ${backwards.status}`);

  const tooLong = await call('POST', '/bookings', { token: P, body: { spaceId: s1, startTime: at(200), endTime: at(500) } });
  check('Booking longer than 4 hours returns 400', tooLong.status === 400, `got ${tooLong.status}`);

  const patBookings = await call('GET', '/bookings', { token: P });
  check('Patron cannot list all bookings (403)', patBookings.status === 403, `got ${patBookings.status}`);

  const libBookings = await call('GET', '/bookings', { token: L });
  check('Librarian lists all bookings (200)', libBookings.status === 200 && libBookings.json?.some((b) => b.id === first.json?.id), `got ${libBookings.status}`);

  const myBookings = await call('GET', '/bookings/mine', { token: P });
  check('GET /bookings/mine returns the patron\'s bookings', myBookings.status === 200 && myBookings.json?.some((b) => b.id === first.json?.id), `got ${myBookings.status}`);

  const cancelOthers = await call('PATCH', `/bookings/${adjacent.json?.id}/cancel`, { token: P });
  check('Patron cannot cancel someone else\'s booking (403)', cancelOthers.status === 403, `got ${cancelOthers.status}`);

  const cancelled = await call('PATCH', `/bookings/${first.json?.id}/cancel`, { token: P });
  check('Patron cancels own booking', cancelled.status === 200 && cancelled.json?.status === 'CANCELLED', `got ${cancelled.status}`);

  const rebook = await call('POST', '/bookings', { token: P, body: { spaceId: s1, startTime: at(0), endTime: at(60) } });
  check('A cancelled slot can be booked again (201)', rebook.status === 201, `got ${rebook.status}`);

  // Clean up the bookings this run created
  for (const b of [rebook, adjacent, otherSpace]) {
    if (b.json?.id) await call('PATCH', `/bookings/${b.json.id}/cancel`, { token: L });
  }
} catch (e) {
  console.error('\nCould not reach the API. Is `npm run start:dev` running? ->', e.message);
  process.exit(1);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
