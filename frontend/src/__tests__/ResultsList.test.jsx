import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ResultsList from '../components/ResultsList';

describe('ResultsList', () => {
  it('renders skeleton cards while loading', () => {
    render(<ResultsList results={[]} isLoading={true} onPostSelect={() => {}} />);
    expect(screen.getAllByTestId('skeleton-card')).toHaveLength(4);
  });

  it('renders empty state when there are no results', () => {
    render(<ResultsList results={[]} isLoading={false} onPostSelect={() => {}} />);
    expect(screen.getByText('No posts found')).toBeInTheDocument();
  });

  it('renders post cards safely with null counts and triggers onPostSelect', () => {
    const onSelect = vi.fn();
    const posts = [
      {
        id: 't3_1',
        subreddit: 'programming',
        author: 'alice',
        title: 'Understanding Raft consensus',
        selftext: 'Leader election and log replication.',
        score: null,
        numComments: 12,
        createdUtc: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        permalink: '/r/programming/comments/1/raft/',
      },
    ];

    render(<ResultsList results={posts} isLoading={false} onPostSelect={onSelect} />);

    expect(screen.getByText('r/programming')).toBeInTheDocument();
    expect(screen.getByText('Understanding Raft consensus')).toBeInTheDocument();
    expect(screen.getByText('0 upvotes')).toBeInTheDocument();
    expect(screen.getByText('12 comments')).toBeInTheDocument();
    expect(screen.getByText('5 minutes ago')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Understanding Raft consensus'));
    expect(onSelect).toHaveBeenCalledWith('t3_1');
  });
});
