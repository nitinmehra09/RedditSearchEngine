import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SearchBar from '../components/SearchBar';

describe('SearchBar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('fetches debounced popular queries and title suggestions and supports keyboard selection', async () => {
    const onSearch = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn((url) => {
        if (url.startsWith('/api/autocomplete/queries')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ['distributed systems'],
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ['Understanding distributed systems consensus'],
        });
      })
    );

    render(<SearchBar onSearch={onSearch} value="" />);
    const input = screen.getByRole('combobox', { name: /search reddit posts/i });

    fireEvent.change(input, { target: { value: 'dist' } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(220);
    });

    expect(screen.getByRole('group', { name: 'Popular searches' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Matching posts' })).toBeInTheDocument();

    // Navigate down twice (popular item -> title item) and press Enter
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSearch).toHaveBeenCalledWith('Understanding distributed systems consensus');
  });

  it('syncs input text when parent resets value prop', () => {
    const { rerender } = render(<SearchBar onSearch={() => {}} value="raft" />);
    const input = screen.getByRole('combobox');
    expect(input).toHaveValue('raft');

    rerender(<SearchBar onSearch={() => {}} value="" />);
    expect(input).toHaveValue('');
  });
});
