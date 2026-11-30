import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function ReadingListPage() {
  const { books, count, removeBook, clearList } = useReadingList();
  const { user } = useAuth();
  const [confirming, setConfirming] = useState(false);

  function handleConfirmClear() {
    clearList();
    setConfirming(false);
  }

  return (
    <section>
      <h1>My reading list</h1>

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
                {/* The safe option keeps focus, so a reflex Enter or Space cancels */}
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
        </>
      )}
    </section>
  );
}