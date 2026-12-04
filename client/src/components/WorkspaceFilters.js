export default function WorkspaceFilters({
  options, value, onFilter, query, onSearch, placeholder, label,
}) {
  return (
    <div className="workspace-filters" role="search" aria-label={label}>
      <label className="workspace-search">
        <span className="sr-only">{placeholder}</span>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" />
        </svg>
        <input type="search" value={query} placeholder={placeholder} onChange={(e) => onSearch(e.target.value)} />
      </label>
      <label className="workspace-filter">
        <span>Show</span>
        <select value={value} onChange={(e) => onFilter(e.target.value)}>
          {options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
    </div>
  );
}
