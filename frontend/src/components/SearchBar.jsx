import { useEffect, useId, useRef, useState } from 'react';
import { fetchAutocomplete, fetchPopularQueries } from '../api';

const DEBOUNCE_MS = 200;
const MIN_PREFIX_LENGTH = 2;

function SearchIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.75} stroke="currentColor" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.637 10.637Z" />
    </svg>
  );
}

function TrendingIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.75} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18 9 11.25l4.306 4.306a11.95 11.95 0 0 1 5.814-5.518l2.74-1.22m0 0-5.94-2.281m5.94 2.28-2.28 5.941" />
    </svg>
  );
}

export default function SearchBar({ onSearch, value = '' }) {
  const [inputValue, setInputValue] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const [titleSuggestions, setTitleSuggestions] = useState([]);
  const [popularQueries, setPopularQueries] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const listboxId = useId();

  if (value !== syncedValue) {
    setSyncedValue(value);
    setInputValue(value);
  }

  // "/" focuses the search input when not already typing in a field
  useEffect(() => {
    const onGlobalKey = (e) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onGlobalKey);
    return () => document.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    const prefix = inputValue.trim();
    if (prefix.length < MIN_PREFIX_LENGTH) {
      setTitleSuggestions([]);
      setPopularQueries([]);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const [titles, popular] = await Promise.allSettled([
        fetchAutocomplete(prefix, { signal: controller.signal }),
        fetchPopularQueries(prefix, { signal: controller.signal }),
      ]);
      if (controller.signal.aborted) return;
      setTitleSuggestions(titles.status === 'fulfilled' && Array.isArray(titles.value) ? titles.value : []);
      setPopularQueries(popular.status === 'fulfilled' && Array.isArray(popular.value) ? popular.value : []);
      setActiveIndex(-1);
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [inputValue]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const items = [
    ...popularQueries.map((text) => ({ kind: 'query', text })),
    ...titleSuggestions.map((text) => ({ kind: 'title', text })),
  ];
  const dropdownVisible = showDropdown && items.length > 0;

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    setShowDropdown(false);
    setActiveIndex(-1);
    onSearch(inputValue);
  };

  const selectSuggestion = (text) => {
    setInputValue(text);
    setShowDropdown(false);
    setActiveIndex(-1);
    onSearch(text);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!showDropdown) {
        setShowDropdown(true);
        return;
      }
      if (items.length === 0) return;
      setActiveIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length === 0) return;
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (dropdownVisible && activeIndex >= 0 && activeIndex < items.length) {
        selectSuggestion(items[activeIndex].text);
      } else {
        handleSubmit();
      }
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
      setActiveIndex(-1);
    }
  };

  const renderItem = (item, index) => (
    <div
      key={`${item.kind}-${index}`}
      id={`${listboxId}-option-${index}`}
      role="option"
      aria-selected={index === activeIndex}
      className={`autocomplete-item${item.kind === 'query' ? ' popular' : ''}${index === activeIndex ? ' selected' : ''}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => selectSuggestion(item.text)}
      onMouseEnter={() => setActiveIndex(index)}
    >
      {item.kind === 'query' ? <TrendingIcon /> : <SearchIcon />}
      <span>{item.text}</span>
    </div>
  );

  return (
    <div className="search-container" ref={containerRef}>
      <form className="search-form" onSubmit={handleSubmit} role="search">
        <div className="search-input-wrap">
          <SearchIcon className="search-input-icon" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label="Search Reddit posts"
            aria-autocomplete="list"
            aria-expanded={dropdownVisible}
            aria-controls={listboxId}
            aria-activedescendant={dropdownVisible && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
            className="search-input"
            placeholder="Search titles and post bodies (e.g. distributed systems, java, spring)..."
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              setShowDropdown(true);
              setActiveIndex(-1);
            }}
            onFocus={() => setShowDropdown(true)}
            onKeyDown={handleKeyDown}
          />
          <kbd className="search-kbd" aria-hidden="true">/</kbd>
        </div>
        <button type="submit" className="btn btn--primary search-submit">
          Search posts
        </button>
      </form>

      {dropdownVisible && (
        <div className="autocomplete-dropdown" id={listboxId} role="listbox" aria-label="Search suggestions">
          {popularQueries.length > 0 && (
            <div role="group" aria-label="Popular searches">
              <div className="autocomplete-group-label" aria-hidden="true">Popular searches</div>
              {items.slice(0, popularQueries.length).map((item, i) => renderItem(item, i))}
            </div>
          )}
          {titleSuggestions.length > 0 && (
            <div role="group" aria-label="Matching posts">
              {popularQueries.length > 0 && (
                <div className="autocomplete-group-label" aria-hidden="true">Matching posts</div>
              )}
              {items.slice(popularQueries.length).map((item, i) => renderItem(item, popularQueries.length + i))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
