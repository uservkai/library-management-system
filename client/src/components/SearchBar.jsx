import { useEffect, useState } from 'react';

// Waits until the user stops typing for `delay` ms before calling onSearch.
export default function SearchBar({ onSearch, delay = 400 }) {
  const [value, setValue] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(value.trim());
    }, delay);

    // Cleanup: every new keystroke cancels the previous pending call
    return () => clearTimeout(timer);
  }, [value, delay, onSearch]);

  return (
    <input
      type="search"
      className="control search"
      placeholder="Search by title or author..."
      aria-label="Search books by title or author"
      value={value}
      onChange={(e) => setValue(e.target.value)}
    />
  );
}
