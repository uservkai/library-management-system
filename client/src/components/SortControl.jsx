export default function SortControl({ value, onChange }) {
  return (
    <select
      className="control"
      aria-label="Sort books"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="title">Sort by title</option>
      <option value="author">Sort by author</option>
    </select>
  );
}
