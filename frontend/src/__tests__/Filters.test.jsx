import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Filters from '../components/Filters';

describe('Filters', () => {
  it('supports multi-select subreddit toggling, clear button, and admin actions', () => {
    const onToggle = vi.fn();
    const onClear = vi.fn();
    const onSeed = vi.fn();
    const onReindex = vi.fn();

    render(
      <Filters
        subreddits={['programming', 'java', 'springboot']}
        selectedSubreddits={['programming', 'java']}
        onToggleSubreddit={onToggle}
        onClearSubreddits={onClear}
        sortBy="relevance"
        onSortChange={() => {}}
        status={{
          redditApiConfigured: false,
          elasticsearchDocCount: 16,
          postgresPostCount: 16,
          trackedSubreddits: ['programming', 'java'],
        }}
        onIngest={() => {}}
        onSeed={onSeed}
        onReindex={onReindex}
      />
    );

    expect(screen.getByRole('button', { name: 'r/programming' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'r/springboot' })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'r/springboot' }));
    expect(onToggle).toHaveBeenCalledWith('springboot');

    fireEvent.click(screen.getByRole('button', { name: /clear \(2\)/i }));
    expect(onClear).toHaveBeenCalled();

    expect(screen.getByTestId('reddit-api-status')).toHaveTextContent('not configured');
    fireEvent.click(screen.getByRole('button', { name: 'Load sample data' }));
    expect(onSeed).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Rebuild search index' }));
    expect(onReindex).toHaveBeenCalled();
  });
});
