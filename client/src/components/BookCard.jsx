import { Link } from 'react-router-dom';

export default function BookCard({ book }) {
  return (
    <Link to={`/books/${book.id}`} className="card">
      <span className="badge">{book.genre?.name ?? 'Uncategorized'}</span>
      <h3 className="card-title">{book.title}</h3>
      <p className="card-author">{book.author}</p>
      <p className="card-meta">
        {book.publishedYear ? `${book.publishedYear} · ` : ''}
        {book.totalCopies} {book.totalCopies === 1 ? 'copy' : 'copies'}
      </p>
    </Link>
  );
}
