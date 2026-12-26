import { describe, expect, it } from 'vitest';
import { wordsFromLyrics } from './db';

describe('wordsFromLyrics', () => {
  it('returns nothing for blank lyrics', () => {
    expect(wordsFromLyrics('  \n ', 10)).toEqual([]);
  });

  it('spreads words evenly across the duration', () => {
    expect(wordsFromLyrics('one two\nthree four', 8)).toEqual([
      { text: 'one', start: 0, end: 2 },
      { text: 'two', start: 2, end: 4 },
      { text: 'three', start: 4, end: 6 },
      { text: 'four', start: 6, end: 8 }
    ]);
  });

  it('keeps a minimum length per word on short audio', () => {
    expect(wordsFromLyrics('a b', 0)[1].end).toBeCloseTo(0.7);
  });
});
