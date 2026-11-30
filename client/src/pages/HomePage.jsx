import { useState } from 'react';
import BookGrid from '../components/BookGrid.jsx';
import GenreFilter from '../components/GenreFilter.jsx';
import SearchBar from '../components/SearchBar.jsx';
import SortControl from '../components/SortControl.jsx';

// HomePage owns the shared filter state; the children just read and update it.
export default function HomePage() {
  const [search, setSearch] = useState('');
  const [genreId, setGenreId] = useState('');
  const [sort, setSort] = useState('title');

  return (
    <section>
      <h1>Browse books</h1>

      <div className="toolbar">
        <SearchBar onSearch={setSearch} />
        <GenreFilter value={genreId} onChange={setGenreId} />
        <SortControl value={sort} onChange={setSort} />
      </div>

      <BookGrid genreId={genreId} search={search} sort={sort} />
    </section>
  );
}
