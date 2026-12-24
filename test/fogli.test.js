import test from 'node:test';
import assert from 'node:assert/strict';
import { celle } from '../public/fogli.js';

test('le celle coprono tutto il foglio, senza buchi né sovrapposizioni', () => {
  assert.deepEqual(celle(100, 200, 1, 1), [{ x: 0, y: 0, w: 100, h: 200 }]);
  assert.deepEqual(celle(100, 200, 2, 2).map(c => [c.x, c.y]), [[0, 0], [50, 0], [0, 100], [50, 100]]);
  const c = celle(101, 203, 3, 4); assert.equal(c.length, 12); assert.equal(c.reduce((n, x) => n + x.w * x.h, 0), 101 * 203);
});
