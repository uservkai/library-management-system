import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReadingListButton from '../components/ReadingListButton.jsx';

const API_URL = import.meta.env.VITE_API_URL;

export default function BookDetail() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'notfound' | 'success'

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    fetch(`${API_URL}/books/${id}`, { signal: controller.signal })
      .then((res) => {
        if (res.status === 404) {
          setStatus('notfound');
          return null;
        }
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json();
      })
      .then((json) => {
        if (json) {
          setBook(json);
          setStatus('success');
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });

    return () => controller.abort();
  }, [id]);

  if (status === 'loading') {
    return (
      <div className="detail" aria-busy="true">
        <span className="sk-line sk-title" />
        <span className="sk-line sk-author" />
        <span className="sk-line sk-meta" />
      </div>
    );
  }

  if (status === 'notfound') {
    return (
      <div className="state-box">
        <h2>Book not found</h2>
        <Link to="/">Back to the catalog</Link>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-box" role="alert">
        <h2>Something went wrong</h2>
        <p>We couldn&rsquo;t load this book. Check that the API is running.</p>
        <Link to="/">Back to the catalog</Link>
      </div>
    );
  }

  const reviews = book.reviews ?? [];
  const average = reviews.length
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  return (
    <article className="detail">
      <Link to="/">&larr; Back to the catalog</Link>

      <span className="badge">{book.genre?.name ?? 'Uncategorized'}</span>
      <h1>{book.title}</h1>
      <p className="card-author">by {book.author}</p>

      <dl className="facts">
        <div>
          <dt>ISBN</dt>
          <dd>{book.isbn}</dd>
        </div>
        <div>
          <dt>Published</dt>
          <dd>{book.publishedYear ?? 'Unknown'}</dd>
        </div>
        <div>
          <dt>Total copies</dt>
          <dd>{book.totalCopies}</dd>
        </div>
      </dl>

      <div className="detail-actions">
        <ReadingListButton book={book} />
      </div>

      <h2>Reviews</h2>
      {reviews.length === 0 ? (
        <p>No reviews yet.</p>
      ) : (
        <>
          <p>
            Average rating: <strong>{average} / 5</strong> ({reviews.length}{' '}
            {reviews.length === 1 ? 'review' : 'reviews'})
          </p>
          <ul className="reviews">
            {reviews.map((review) => (
              <li key={review.id}>
                <strong>{review.rating} / 5</strong>
                {review.comment ? <span> &mdash; {review.comment}</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}
