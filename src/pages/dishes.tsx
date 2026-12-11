import { useState, useCallback, useMemo } from "react";
import Navigation from "@/components/Navigation";
import IdeasTableRow from "@/components/IdeasTableRow";
import { useIdeas, type Idea } from "@/hooks/useIdeas";

type DateFilterOption = "any" | "7days" | "14days" | "21days" | "28days";
type TagFilterMode = "OR" | "AND";
const MIN_MADE_OPTIONS = [2, 3, 5, 10] as const;
type SortOption = "newest" | "oldest" | "alphabetical" | "mostMade" | "leastMade";

export default function Ideas() {
  const [showHidden, setShowHidden] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [dateFilter, setDateFilter] = useState<DateFilterOption>("any");
  const [sortOrder, setSortOrder] = useState<SortOption>("oldest");
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [minMade, setMinMade] = useState<number | null>(null);
  const [tagFilterMode, setTagFilterMode] = useState<TagFilterMode>("OR");
  const { ideas, isLoading, error, toggleMealVisibility, updateMealTags, renameDishAllInstances, deleteAllInstancesOfDish } = useIdeas();

  // The expanded row already asks for confirmation before hiding, so toggle directly.
  const handleToggleHidden = useCallback(async (idea: Idea) => {
    try {
      await toggleMealVisibility(idea.mealName, !idea.hidden);
    } catch (error) {
      console.error('Error toggling dish visibility:', error);
    }
  }, [toggleMealVisibility]);

  // Extract all unique tags from all ideas
  const allUniqueTags = useMemo(() => {
    const tagSet = new Set<string>();
    ideas.forEach(idea => {
      idea.tags?.forEach(tag => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [ideas]);

  // Toggle tag selection
  const toggleTagSelection = useCallback((tag: string) => {
    setSelectedTags(prev => {
      const newSet = new Set(prev);
      if (newSet.has(tag)) {
        newSet.delete(tag);
      } else {
        newSet.add(tag);
      }
      return newSet;
    });
  }, []);

  // Clear all tag filters
  const clearTagFilters = useCallback(() => {
    setSelectedTags(new Set());
  }, []);

  // Filter ideas based on date, tags, and hidden status
  const visibleIdeas = useMemo(() => {
    let filtered = ideas;

    // Filter by hidden status
    if (!showHidden) {
      filtered = filtered.filter(idea => !idea.hidden);
    }

    // Filter by date
    if (dateFilter !== "any") {
      const now = Date.now();
      const daysMap: Record<Exclude<DateFilterOption, "any">, number> = {
        "7days": 7,
        "14days": 14,
        "21days": 21,
        "28days": 28,
      };
      const days = daysMap[dateFilter];
      const cutoffTime = now - (days * 24 * 60 * 60 * 1000);

      filtered = filtered.filter(idea => {
        const lastMadeTime = idea.lastMade.toMillis();
        return lastMadeTime < cutoffTime;
      });
    }

    // Filter by how many times the dish has been made
    if (minMade !== null) {
      filtered = filtered.filter(idea => idea.count >= minMade);
    }

    // Filter by tags with AND/OR logic
    if (selectedTags.size > 0) {
      if (tagFilterMode === "OR") {
        // OR logic - show dishes with ANY selected tag
        filtered = filtered.filter(idea =>
          idea.tags?.some(tag => selectedTags.has(tag))
        );
      } else {
        // AND logic - show dishes with ALL selected tags
        filtered = filtered.filter(idea =>
          Array.from(selectedTags).every(selectedTag => idea.tags?.includes(selectedTag))
        );
      }
    }

    const sortedIdeas = [...filtered];

    switch (sortOrder) {
      case "oldest":
        sortedIdeas.sort(
          (a, b) =>
            a.lastMade.toMillis() - b.lastMade.toMillis() ||
            a.mealName.localeCompare(b.mealName)
        );
        break;
      case "mostMade":
        sortedIdeas.sort(
          (a, b) =>
            b.count - a.count ||
            a.mealName.localeCompare(b.mealName)
        );
        break;
      case "leastMade":
        sortedIdeas.sort(
          (a, b) =>
            a.count - b.count ||
            a.mealName.localeCompare(b.mealName)
        );
        break;
      case "alphabetical":
        sortedIdeas.sort(
          (a, b) =>
            a.mealName.localeCompare(b.mealName) ||
            a.lastMade.toMillis() - b.lastMade.toMillis()
        );
        break;
      case "newest":
      default:
        sortedIdeas.sort(
          (a, b) =>
            b.lastMade.toMillis() - a.lastMade.toMillis() ||
            a.mealName.localeCompare(b.mealName)
        );
        break;
    }

    return sortedIdeas;
  }, [ideas, showHidden, dateFilter, minMade, selectedTags, tagFilterMode, sortOrder]);

  const hiddenCount = useMemo(() =>
    ideas.filter(i => i.hidden).length,
    [ideas]
  );

  const hasActiveFilters = dateFilter !== "any" || minMade !== null || selectedTags.size > 0;

  const clearAllFilters = useCallback(() => {
    setDateFilter("any");
    setMinMade(null);
    setSelectedTags(new Set());
  }, []);

  if (error) {
    return (
      <main className="container">
        <Navigation currentPage="dishes" />
        <h1>Dishes</h1>
        <p className="error-message">Error loading dishes: {error.message}</p>
      </main>
    );
  }

  return (
    <main className="container">
      <Navigation currentPage="dishes" />
      <div className="page-header">
        <h1>Dishes</h1>
        <button
          className="filter-button"
          onClick={() => setShowFilters(!showFilters)}
          title="Filter options"
        >
          🔍 Filter
        </button>
      </div>

      <div className="dishes-toolbar">
        <div className="toolbar-sort">
          <label htmlFor="dish-sort-order">Sort:</label>
          <select
            id="dish-sort-order"
            className="sort-select-inline"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as SortOption)}
          >
            <option value="newest">Last made: newest first</option>
            <option value="oldest">Last made: oldest first</option>
            <option value="mostMade">Times made: most first</option>
            <option value="leastMade">Times made: fewest first</option>
            <option value="alphabetical">Name: A–Z</option>
          </select>
        </div>
      </div>

      {showFilters && (
        <div className="ideas-filters">
          <h3 className="filter-section-title">Filters</h3>

          {/* Date Filter */}
          <div className="filter-section">
            <label className="filter-label">
              Last made {dateFilter !== "any" ? `${dateFilter.replace("days", "")}+ days ago` : "...days ago"}
            </label>
            <div className="date-filter-chips">
              <button
                className={`date-filter-chip ${dateFilter === "7days" ? 'selected' : ''}`}
                onClick={() => setDateFilter(dateFilter === "7days" ? "any" : "7days")}
              >
                7
              </button>
              <button
                className={`date-filter-chip ${dateFilter === "14days" ? 'selected' : ''}`}
                onClick={() => setDateFilter(dateFilter === "14days" ? "any" : "14days")}
              >
                14
              </button>
              <button
                className={`date-filter-chip ${dateFilter === "21days" ? 'selected' : ''}`}
                onClick={() => setDateFilter(dateFilter === "21days" ? "any" : "21days")}
              >
                21
              </button>
              <button
                className={`date-filter-chip ${dateFilter === "28days" ? 'selected' : ''}`}
                onClick={() => setDateFilter(dateFilter === "28days" ? "any" : "28days")}
              >
                28
              </button>
            </div>
          </div>

          {/* Clear Date Filter */}
          {dateFilter !== "any" && (
            <div className="filter-section" style={{ marginTop: '-0.75rem', marginBottom: '0.5rem' }}>
              <button
                className="clear-tags-button"
                onClick={() => setDateFilter("any")}
                title="Clear date filter"
              >
                Clear date filter
              </button>
            </div>
          )}

          {/* Times Made Filter */}
          <div className="filter-section">
            <label className="filter-label">
              Made {minMade !== null ? `${minMade}+ times` : "at least...times"}
            </label>
            <div className="date-filter-chips">
              {MIN_MADE_OPTIONS.map(n => (
                <button
                  key={n}
                  className={`date-filter-chip ${minMade === n ? 'selected' : ''}`}
                  onClick={() => setMinMade(minMade === n ? null : n)}
                  aria-pressed={minMade === n}
                  title={`Only dishes made ${n} or more times`}
                >
                  {n}+
                </button>
              ))}
            </div>
          </div>

          {/* Tag Filter */}
          {allUniqueTags.length > 0 && (
            <div className="filter-section">
              <div className="filter-label-row">
                <label className="filter-label">Tags</label>
                {selectedTags.size > 0 && (
                  <button
                    className="clear-tags-button"
                    onClick={clearTagFilters}
                    title="Clear tag filters"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="tag-filter-chips">
                {allUniqueTags.map(tag => (
                  <button
                    key={tag}
                    className={`tag-filter-chip ${selectedTags.has(tag) ? 'selected' : ''}`}
                    onClick={() => toggleTagSelection(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
              {selectedTags.size > 1 && (
                <div className="tag-logic-toggle">
                  <label className="filter-label" style={{ marginBottom: '0.5rem' }}>Match:</label>
                  <div className="tag-logic-buttons">
                    <button
                      className={`tag-logic-button ${tagFilterMode === "OR" ? 'selected' : ''}`}
                      onClick={() => setTagFilterMode("OR")}
                      title="Show dishes with ANY selected tag"
                    >
                      Any tag (OR)
                    </button>
                    <button
                      className={`tag-logic-button ${tagFilterMode === "AND" ? 'selected' : ''}`}
                      onClick={() => setTagFilterMode("AND")}
                      title="Show dishes with ALL selected tags"
                    >
                      All tags (AND)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Show Hidden Toggle */}
          {hiddenCount > 0 && (
            <div className="filter-section">
              <label className="filter-toggle">
                <input
                  type="checkbox"
                  checked={showHidden}
                  onChange={(e) => setShowHidden(e.target.checked)}
                />
                <span className="filter-label">Show Hidden</span>
              </label>
            </div>
          )}
        </div>
      )}

      {isLoading ? (
        <p>Loading dishes...</p>
      ) : visibleIdeas.length > 0 ? (
        <>
          <p className="subtitle">
            {hasActiveFilters || !showHidden ? (
              <>
                {visibleIdeas.length} of {ideas.length} dish{ideas.length === 1 ? "" : "es"}
                {showHidden && hiddenCount > 0 && (
                  <span className="hidden-count"> ({hiddenCount} hidden)</span>
                )}
              </>
            ) : (
              <>
                {visibleIdeas.length} unique dish{visibleIdeas.length === 1 ? "" : "es"}
                {showHidden && hiddenCount > 0 && (
                  <span className="hidden-count"> ({hiddenCount} hidden)</span>
                )}
              </>
            )}
          </p>
          <table className="ideas-table">
            <thead>
              <tr>
                <th>Dish</th>
                <th>Last Made</th>
                <th title="Times made">Made</th>
                <th>Tags</th>
                <th>Info</th>
              </tr>
            </thead>
            <tbody>
              {visibleIdeas.map(idea => (
                <IdeasTableRow
                  key={idea.mealName}
                  idea={idea}
                  onConfirmHide={handleToggleHidden}
                  onTagsUpdated={updateMealTags}
                  onRenameDish={renameDishAllInstances}
                  onDeleteAllInstances={deleteAllInstancesOfDish}
                  allExistingTags={allUniqueTags}
                />
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <div className="empty-state">
          {ideas.length === 0 ? (
            <p>No dishes recorded yet. Add your first dish from the home page.</p>
          ) : hasActiveFilters ? (
            <>
              <p>No dishes match your filters.</p>
              <button className="clear-tags-button" onClick={clearAllFilters}>
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p>All your dishes are hidden.</p>
              <button className="clear-tags-button" onClick={() => setShowHidden(true)}>
                Show hidden dishes
              </button>
            </>
          )}
        </div>
      )}
    </main>
  );
}
