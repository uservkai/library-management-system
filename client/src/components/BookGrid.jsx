import { useEffect, useMemo, useState } from 'react';
import BookCard from './BookCard.jsx';
import BookCardSkeleton from './BookCardSkeleton.jsx';

const API_URL = import.meta.env.VITE_API_URL;

export default function BookGrid({ genreId, search, sort }) {
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'success'
  const [attempt, setAttempt] = useState(0); // bump to retry after an error

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    // limit=100 is the API maximum, so the whole catalog arrives in one request
    const params = new URLSearchParams({ limit: '100' });
    if (genreId) params.set('genreId', genreId);
    if (search) params.set('search', search);

    fetch(`${API_URL}/books?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json();
      })
      .then((json) => {
        setBooks(json.data);
        setStatus('success');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });

    // Cancels the in-flight request if filters change or the component unmounts
    return () => controller.abort();
  }, [genreId, search, attempt]);

  const sortedBooks = useMemo(
    () => [...books].sort((a, b) => a[sort].localeCompare(b[sort])),
    [books, sort],
  );

  if (status === 'loading') {
    return (
      <div className="grid" aria-busy="true" aria-label="Loading books">
        {Array.from({ length: 8 }, (_, i) => (
          <BookCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-box" role="alert">
        <h2>Something went wrong</h2>
        <p>We couldn&rsquo;t load the books. Check that the API is running and try again.</p>
        <button type="button" className="button" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (sortedBooks.length === 0) {
    return (
      <div className="state-box">
        <h2>No books found</h2>
        <p>Try a different search or genre.</p>
      </div>
    );
  }

  return (
    <div className="grid">
      {sortedBooks.map((book) => (
        <BookCard key={book.id} book={book} />
      ))}
    </div>
  );
}
