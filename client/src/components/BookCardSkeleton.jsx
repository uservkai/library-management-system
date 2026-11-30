// Placeholder card shown while books load (stretch: skeleton UI)
export default function BookCardSkeleton() {
  return (
    <div className="card skeleton" aria-hidden="true">
      <span className="sk-line sk-badge" />
      <span className="sk-line sk-title" />
      <span className="sk-line sk-author" />
      <span className="sk-line sk-meta" />
    </div>
  );
}
