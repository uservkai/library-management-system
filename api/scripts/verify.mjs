// Smoke test for the running API. Usage (from api/):  node scripts/verify.mjs
// Optional: BASE_URL=http://localhost:3000 node scripts/verify.mjs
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

const isbn = '978' + String(Date.now()).slice(-10); // unique 13-digit ISBN per run
const newBook = { title: 'Verify Script Book', author: 'Test Author', isbn, totalCopies: 2, genreId: 1 };

try {
  const lib = await call('POST', '/auth/login', { body: { email: 'librarian@library.test', password: 'Librarian123!' } });
  check('Login (librarian) returns 200 + access_token', lib.status === 200 && !!lib.json?.access_token, `got ${lib.status}`);
  const libToken = lib.json?.access_token;

  const pat = await call('POST', '/auth/login', { body: { email: 'patron@library.test', password: 'Patron123!' } });
  check('Login (patron) returns 200 + access_token', pat.status === 200 && !!pat.json?.access_token, `got ${pat.status}`);
  const patToken = pat.json?.access_token;

  const bad = await call('POST', '/auth/login', { body: { email: 'librarian@library.test', password: 'wrong-password' } });
  check('Login with wrong password returns 401', bad.status === 401, `got ${bad.status}`);

  const created = await call('POST', '/books', { token: libToken, body: newBook });
  check('Create book as librarian returns 201', created.status === 201, `got ${created.status} ${JSON.stringify(created.json)}`);

  const asPatron = await call('POST', '/books', { token: patToken, body: { ...newBook, isbn: '978' + String(Date.now() + 1).slice(-10) } });
  check('Create book as patron returns 403', asPatron.status === 403, `got ${asPatron.status}`);

  const noToken = await call('POST', '/books', { body: newBook });
  check('Create book with no token returns 401', noToken.status === 401, `got ${noToken.status}`);

  const badBody = await call('POST', '/books', { token: libToken, body: { ...newBook, isbn: '9780000000001', totalCopies: 'abc' } });
  check('Create book with bad body returns 400', badBody.status === 400, `got ${badBody.status}`);

  const list = await call('GET', '/books?genreId=1&search=le guin&page=1&limit=2');
  check('GET /books with filters returns 200 + data + meta', list.status === 200 && Array.isArray(list.json?.data) && !!list.json?.meta, `got ${list.status}`);
  check('Search matches author (Le Guin)', (list.json?.data ?? []).length > 0 && list.json.data.every((b) => b.genreId === 1), JSON.stringify(list.json?.meta));

  const page2 = await call('GET', '/books?page=2&limit=5');
  check('Pagination: page 2 / limit 5 returns 5 books', page2.status === 200 && page2.json?.data?.length === 5 && page2.json.meta.page === 2, `got ${page2.status}`);

  const profile = await call('GET', '/users/profile', { token: libToken });
  check('GET /users/profile returns 200 and no password', profile.status === 200 && profile.json?.email === 'librarian@library.test' && !('password' in (profile.json ?? {})), `got ${profile.status}`);

  const noProfile = await call('GET', '/users/profile');
  check('GET /users/profile without token returns 401', noProfile.status === 401, `got ${noProfile.status}`);

  const delGenre = await call('DELETE', '/genres/1', { token: libToken });
  check('Delete genre that has books returns 409', delGenre.status === 409, `got ${delGenre.status}`);

  const genres = await call('GET', '/genres');
  check('GET /genres returns 200 with 4+ genres', genres.status === 200 && genres.json?.length >= 4, `got ${genres.status}`);

  const reg = await call('POST', '/auth/register', { body: { email: `verify${Date.now()}@library.test`, name: 'Verify User', password: 'Password123!' } });
  check('Register returns 201 as PATRON, no password in response', reg.status === 201 && reg.json?.role === 'PATRON' && !('password' in (reg.json ?? {})), `got ${reg.status}`);

  // Clean up the book this script created
  if (created.json?.id) {
    const del = await call('DELETE', `/books/${created.json.id}`, { token: libToken });
    check('Delete the test book as librarian returns 200', del.status === 200, `got ${del.status}`);
  }
} catch (e) {
  console.error('\nCould not reach the API. Is `npm run start:dev` running? ->', e.message);
  process.exit(1);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);