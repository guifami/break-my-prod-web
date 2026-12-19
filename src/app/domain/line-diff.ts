export interface DiffLine {
  readonly kind: 'same' | 'removed' | 'added' | 'gap';
  readonly text: string;
}

/** Line diff based on the longest common subsequence. Files here have fewer than a hundred lines. */
export function lineDiff(original: string, patched: string): DiffLine[] {
  const before = original.trimEnd().split('\n');
  const after = patched.trimEnd().split('\n');
  const common = commonLengths(before, after);
  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      lines.push({ kind: 'same', text: before[i] });
      i++;
      j++;
    } else if (j === after.length || (i < before.length && common[i + 1][j] >= common[i][j + 1])) {
      lines.push({ kind: 'removed', text: before[i] });
      i++;
    } else {
      lines.push({ kind: 'added', text: after[j] });
      j++;
    }
  }
  return lines;
}

/** Replaces the lines far from any change with a single gap. */
export function aroundChanges(lines: readonly DiffLine[], context = 3): DiffLine[] {
  const changes = lines.flatMap((line, index) => (line.kind === 'same' ? [] : [index]));
  const isNear = (index: number) => changes.some((change) => Math.abs(change - index) <= context);
  return lines.flatMap((line, index): DiffLine[] => {
    if (isNear(index)) {
      return [line];
    }
    return index === 0 || isNear(index - 1) ? [{ kind: 'gap', text: '' }] : [];
  });
}

/** common[i][j] is how many lines before[i..] and after[j..] share, in order. */
function commonLengths(before: string[], after: string[]): number[][] {
  const common = Array.from({ length: before.length + 1 }, () =>
    new Array<number>(after.length + 1).fill(0),
  );
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      common[i][j] =
        before[i] === after[j]
          ? common[i + 1][j + 1] + 1
          : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }
  return common;
}
