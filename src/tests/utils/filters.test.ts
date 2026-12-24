import { describe, it, expect } from 'vitest';
import { buildExactFilter, buildTextFilter } from '../../utils/filters';

describe('buildTextFilter', () => {
  it('escapes regex metacharacters and ignores leading articles', () => {
    const filter = buildTextFilter({ name: 'los br', alias: 'a.*(' });

    expect(filter.name).toEqual({ $regex: 'br', $options: 'i' });
    expect((filter.alias as { $regex: string }).$regex).toContain(
      '\\.\\*\\(',
    );
  });

  it('expands vowels into accent variants', () => {
    const filter = buildTextFilter({ name: 'capitan' });
    const pattern = (filter.name as { $regex: string }).$regex;

    expect(pattern).toContain('[aáàäâã]');
    expect(filter.name).toHaveProperty('$options', 'i');
  });

  it('ignores empty terms and fields outside the whitelist', () => {
    expect(buildTextFilter({ name: '   ', password: 'secreto' })).toEqual({});
  });
});

describe('buildExactFilter', () => {
  it('builds an anchored case-insensitive exact match', () => {
    expect(buildExactFilter({ category: 'hero' })).toEqual({
      category: { $regex: '^hero$', $options: 'i' },
    });
  });

  it('omits category=all but keeps status outside the whitelist untouched', () => {
    expect(buildExactFilter({ category: 'ALL', status: 'Active' })).toEqual({
      status: { $regex: '^Active$', $options: 'i' },
    });
  });
});
