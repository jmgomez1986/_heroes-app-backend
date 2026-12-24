import { describe, it, expect } from 'vitest';
import {
  assertSafeSeedTarget,
  databaseNameOf,
  PRODUCTION_DB_NAME,
} from '../../utils/seed-guard';

const prodReplicaSetUri =
  'mongodb://heroes_user:secret@ac-captlx4-shard-00-00.ycpjepp.mongodb.net:27017,' +
  'ac-captlx4-shard-00-01.ycpjepp.mongodb.net:27017,' +
  'ac-captlx4-shard-00-02.ycpjepp.mongodb.net:27017/heroesapp_node' +
  '?tls=true&authSource=admin&retryWrites=true&w=majority';

describe('databaseNameOf', () => {
  it('extracts the DB name from an Atlas replica set URI', () => {
    expect(databaseNameOf(prodReplicaSetUri)).toBe('heroesapp_node');
  });

  it('extracts the DB name from a mongodb+srv URI', () => {
    expect(
      databaseNameOf(
        'mongodb+srv://user:pass@cluster0.abcde.mongodb.net/heroesapp_dev?retryWrites=true',
      ),
    ).toBe('heroesapp_dev');
  });

  it('returns undefined when the URI has no database name', () => {
    expect(databaseNameOf('mongodb://localhost:27017')).toBeUndefined();
    expect(databaseNameOf('mongodb://localhost:27017/')).toBeUndefined();
  });
});

describe('assertSafeSeedTarget', () => {
  it('blocks the seed when MONGODB_URI points at production', () => {
    expect(() => assertSafeSeedTarget(prodReplicaSetUri, {})).toThrow(
      `MONGODB_URI apunta a la base de producción "${PRODUCTION_DB_NAME}": seed bloqueado.`,
    );
  });

  it('allows production only with the explicit strict flag', () => {
    expect(() =>
      assertSafeSeedTarget(prodReplicaSetUri, {
        ALLOW_DESTRUCTIVE_SEED: 'true',
      }),
    ).not.toThrow();
  });

  it('does not enable production for a non-"true" flag value', () => {
    expect(() =>
      assertSafeSeedTarget(prodReplicaSetUri, {
        ALLOW_DESTRUCTIVE_SEED: 'TRUE',
      }),
    ).toThrow();
  });

  it('allows a development database without any flag', () => {
    expect(() =>
      assertSafeSeedTarget(
        'mongodb://heroes_dev:pass@ac-captlx4-shard-00-00.ycpjepp.mongodb.net:27017/heroesapp_dev?tls=true',
        {},
      ),
    ).not.toThrow();
  });

  it('allows an undefined URI (connectDB reports the missing env var)', () => {
    expect(() => assertSafeSeedTarget(undefined, {})).not.toThrow();
  });
});
