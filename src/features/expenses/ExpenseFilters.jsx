export default function ExpenseFilters({ search, setSearch, query, categories, changeFilters, invalidDates }) {
  function changeSort(event) {
    const [sortField, direction] = event.target.value.split(':')
    changeFilters({ sortField, ascending: direction === 'asc' })
  }

  const sort = `${query.sortField}:${query.ascending ? 'asc' : 'desc'}`
  return (
    <>
      <div className="expense-filters">
        <label>
          Search title
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <div className="form-field">
          <label htmlFor="filter-category">Filter by category</label>
          <select id="filter-category" value={query.categoryId} onChange={(event) => changeFilters({ categoryId: event.target.value })}>
            <option value="">All categories</option>
            {categories?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </div>
        <label>
          Start date
          <input
            type="date"
            value={query.startDate}
            onChange={(event) => changeFilters({ startDate: event.target.value })}
            aria-invalid={invalidDates || undefined}
            aria-describedby={invalidDates ? 'expense-date-filter-error' : undefined}
          />
        </label>
        <label>
          End date
          <input
            type="date"
            value={query.endDate}
            onChange={(event) => changeFilters({ endDate: event.target.value })}
            aria-invalid={invalidDates || undefined}
            aria-describedby={invalidDates ? 'expense-date-filter-error' : undefined}
          />
        </label>
        <div className="form-field">
          <label htmlFor="expense-sort">Sort by</label>
          <select id="expense-sort" value={sort} onChange={changeSort}>
            <option value="expense_date:desc">Date, newest first</option>
            <option value="expense_date:asc">Date, oldest first</option>
            <option value="amount:desc">Amount, highest first</option>
            <option value="amount:asc">Amount, lowest first</option>
          </select>
        </div>
      </div>
      {invalidDates && <p id="expense-date-filter-error" role="alert">Start date must be on or before end date.</p>}
    </>
  )
}
