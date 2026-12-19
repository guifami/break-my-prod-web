import { aroundChanges, lineDiff } from './line-diff';

const render = (original: string, patched: string) =>
  lineDiff(original, patched).map(({ kind, text }) => `${kind} ${text}`);

describe('lineDiff', () => {
  it('keeps equal lines and marks a replacement as removed then added', () => {
    expect(render('a\nget()\nc\n', 'a\nget(2)\nc\n')).toEqual([
      'same a',
      'removed get()',
      'added get(2)',
      'same c',
    ]);
  });

  it('marks lines added at the end', () => {
    expect(render('a', 'a\nb\nc')).toEqual(['same a', 'added b', 'added c']);
  });

  it('marks lines removed from the end', () => {
    expect(render('a\nb', 'a')).toEqual(['same a', 'removed b']);
  });

  it('finds an insertion in the middle without touching what follows', () => {
    expect(render('a\nc\nd', 'a\nb\nc\nd')).toEqual(['same a', 'added b', 'same c', 'same d']);
  });
});

describe('aroundChanges', () => {
  it('hides what is far from the change, at the start and at the end', () => {
    const lines = lineDiff('a\nb\nc\nd\ne\nf', 'a\nb\nc\nX\nd\ne\nf');

    expect(aroundChanges(lines, 1).map(({ kind, text }) => `${kind} ${text}`)).toEqual([
      'gap ',
      'same c',
      'added X',
      'same d',
      'gap ',
    ]);
  });

  it('shows short files whole', () => {
    const lines = lineDiff('a\nb', 'a\nc');

    expect(aroundChanges(lines)).toEqual(lines);
  });
});
