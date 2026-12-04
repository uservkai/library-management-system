import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';
import { apiFetch } from '../lib/api.js';

const MAX_PER_REQUEST = 10; // matches the API limit

export default function ReadingListPage() {
  const { books, count, removeBook, clearList } = useReadingList();
  const { user, token, logout } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [requestedCount, setRequestedCount] = useState(0);

  function handleConfirmClear() {
    clearList();
    setConfirming(false);
  }

  // Turn the server's "book(s): 3, 7" message into titles from the list
  function explain(err) {
    const match = err.message.match(/^(.*open request for book\(s\)): ([\d, ]+)$/);
    if (!match) return err.message;
    const titles = match[2]
      .split(',')
      .map((id) => books.find((b) => b.id === Number(id.trim()))?.title ?? `#${id.trim()}`);
    return `${match[1]}: ${titles.join(', ')}`;
  }

  async function handleRequest() {
    setRequestError('');
    setRequestedCount(0);
    setRequesting(true);

    try {
      const created = await apiFetch('/borrow-requests', {
        method: 'POST',
        token,
        body: { bookIds: books.map((b) => b.id) },
      });
      // These books are now requested, so take them off the list
      created.forEach((request) => removeBook(request.bookId));
      setRequestedCount(created.length);
    } catch (err) {
      if (err.status === 401) logout();
      setRequestError(explain(err));
    } finally {
      setRequesting(false);
    }
  }

  return (
    <section>
      <h1>My reading list</h1>

      {requestedCount > 0 && (
        <p className="notice" role="status">
          Requested {requestedCount} {requestedCount === 1 ? 'book' : 'books'}. A librarian will review{' '}
          {requestedCount === 1 ? 'it' : 'them'}. Track progress in <Link to="/my-activity">My activity</Link>.
        </p>
      )}

      {!user && count > 0 && (
        <p className="muted">
          This list is saved in this browser. <Link to="/login">Log in</Link> to keep it with your account.
        </p>
      )}

      {count === 0 ? (
        <div className="state-box">
          <h2>Your reading list is empty</h2>
          <p>Open a book and choose &ldquo;Add to reading list&rdquo;.</p>
          <Link to="/">Browse the catalog</Link>
        </div>
      ) : (
        <>
          <ul className="list">
            {books.map((book) => (
              <li key={book.id} className="list-item">
                <div>
                  <Link to={`/books/${book.id}`}>
                    <strong>{book.title}</strong>
                  </Link>
                  <div className="muted">
                    {book.author}
                    {book.genre ? ` · ${book.genre}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => removeBook(book.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>

          {requestError && (
            <p className="form-error" role="alert">
              {requestError}
            </p>
          )}

          <div className="list-actions">
            {user ? (
              <button
                type="button"
                className="button"
                disabled={requesting || count > MAX_PER_REQUEST}
                onClick={handleRequest}
              >
                {requesting ? 'Sending request...' : `Request to borrow (${count})`}
              </button>
            ) : (
              <Link
                to="/login"
                state={{ from: { pathname: '/reading-list' } }}
                className="button button-link"
              >
                Log in to request these books
              </Link>
            )}

            {confirming ? (
              <div
                className="confirm-box"
                role="alertdialog"
                aria-label="Confirm clearing the reading list"
                onKeyDown={(e) => e.key === 'Escape' && setConfirming(false)}
              >
                <p>
                  Remove all {count} {count === 1 ? 'book' : 'books'} from your reading list? This
                  can&rsquo;t be undone.
                </p>
                <div className="confirm-actions">
                  <button type="button" className="button button-danger" onClick={handleConfirmClear}>
                    Yes, clear list
                  </button>
                  {/* The safe option has focus, so a reflex Enter or Space cancels */}
                  <button type="button" className="button" autoFocus onClick={() => setConfirming(false)}>
                    Keep my list
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setConfirming(true)}
              >
                Clear list
              </button>
            )}
          </div>

          {count > MAX_PER_REQUEST && (
            <p className="muted">You can request up to {MAX_PER_REQUEST} books at a time. Remove a few to continue.</p>
          )}
        </>
      )}
    </section>
  );
}
