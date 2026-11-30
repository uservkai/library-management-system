import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL;

export default function GenreFilter({ value, onChange }) {
  const [genres, setGenres] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_URL}/genres`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json();
      })
      .then(setGenres)
      .catch((err) => {
        if (err.name !== 'AbortError') setFailed(true);
      });

    return () => controller.abort();
  }, []);

  return (
    <select
      className="control"
      aria-label="Filter by genre"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={failed}
    >
      <option value="">{failed ? 'Genres unavailable' : 'All genres'}</option>
      {genres.map((genre) => (
        <option key={genre.id} value={genre.id}>
          {genre.name}
        </option>
      ))}
    </select>
  );
}
