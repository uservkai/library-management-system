import { useReadingList } from '../context/ReadingListContext.jsx';

export default function ReadingListButton({ book }) {
  const { addBook, removeBook, hasBook } = useReadingList();
  const inList = hasBook(book.id);

  return (
    <button
      type="button"
      className={inList ? 'button button-secondary' : 'button'}
      aria-pressed={inList}
      onClick={() => (inList ? removeBook(book.id) : addBook(book))}
    >
      {inList ? 'Remove from reading list' : 'Add to reading list'}
    </button>
  );
}
