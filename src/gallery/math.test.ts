import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePrintCrop,
  computeDomCrop,
  GALLERY,
  getFocusPose,
  getWalkOffset,
  getWalkPose,
  interpolateGlidePose,
  poseToCameraTransform,
  shortestAngle,
  snapSlotTarget,
} from './math';
import { PRINTS, formatPrice } from './data';
import { addToBag, clampQty, getBagCount, getBagSubtotal, removeLine, updateLineQty } from './cart';

test('computePrintCrop computes exact 6px inset boxes and flipped UV offsets', () => {
  const c0 = computePrintCrop(0);
  assert.equal(c0.x, 6);
  assert.equal(c0.y, 6);
  assert.equal(c0.w, 563);
  assert.equal(c0.h, 757);
  assert.ok(Math.abs(c0.repeatX - 563 / 1744) < 1e-9);
  assert.ok(Math.abs(c0.repeatY - 757 / 2336) < 1e-9);
  assert.ok(Math.abs(c0.offsetX - 6 / 1744) < 1e-9);
  assert.ok(Math.abs(c0.offsetY - (1 - (6 + 757) / 2336)) < 1e-9);

  const c8 = computePrintCrop(8);
  assert.equal(c8.x, 1174);
  assert.equal(c8.y, 1561);
  assert.equal(c8.w, 563);
  assert.equal(c8.h, 768);
});

test('computeDomCrop scales sheet and positions negative crop offsets', () => {
  const c0 = computePrintCrop(0);
  const style = computeDomCrop(c0, c0.w, c0.h);
  assert.equal(style.backgroundSize, '1744.00px 2336.00px');
  assert.equal(style.backgroundPosition, '-6.00px -6.00px');
});

test('shortestAngle wraps across +/- PI boundary', () => {
  const current = Math.PI - 0.1;
  const target = -Math.PI + 0.1;
  const resolved = shortestAngle(target, current);
  assert.ok(Math.abs(resolved - (current + 0.2)) < 1e-9);

  const resolvedNeg = shortestAngle(Math.PI - 0.1, -Math.PI + 0.1);
  assert.ok(Math.abs(resolvedNeg - (-Math.PI + 0.1 - 0.2)) < 1e-9);
});

test('snapSlotTarget advances forward on next (d=+1) and backward on prev (d=-1)', () => {
  const d = getWalkOffset(false);
  const next = snapSlotTarget(d, 1, d);
  assert.ok(Math.abs(next - (d - GALLERY.STEP)) < 1e-9);
  const prev = snapSlotTarget(d, -1, d);
  assert.ok(Math.abs(prev - (d + GALLERY.STEP)) < 1e-9);
});

test('poseToCameraTransform faces outer wall at yaw=+PI/2 and inner wall at yaw=-PI/2', () => {
  const outer = poseToCameraTransform(getFocusPose(0, 'outer', false));
  assert.ok(Math.abs(outer.position[0] - (18 - 4.26)) < 1e-6);
  assert.ok(Math.abs(outer.position[2]) < 1e-6);
  // Looking along +X (outward normal at th=0)
  assert.ok(outer.lookAt[0] > outer.position[0]);

  const inner = poseToCameraTransform(getFocusPose(0, 'inner', false));
  assert.ok(Math.abs(inner.position[0] - (12.2 + 4.26)) < 1e-6);
  // Looking along -X (inward normal at th=0)
  assert.ok(inner.lookAt[0] < inner.position[0]);
});

test('interpolateGlidePose starts at from, leads travel (quartic th) over turn (quad yaw), ends at to', () => {
  const from = getWalkPose(0.5, false);
  const to = getFocusPose(0, 'outer', false);
  const mid = interpolateGlidePose(from, to, 0.5);
  assert.ok(mid.th < 0.1 && mid.th > 0); // quartic easeOut at 0.5 is 1 - 0.0625 = 0.9375
  assert.ok(Math.abs(mid.yaw - (from.yaw + (to.yaw - from.yaw) * 0.75)) < 1e-6); // quad easeOut at 0.5 is 0.75
  const end = interpolateGlidePose(from, to, 1);
  assert.deepEqual(end, to);
});

test('catalog has 9 prints and bag operations merge, update, clamp, and total cleanly', () => {
  assert.equal(PRINTS.length, 9);
  assert.equal(PRINTS[0].title, 'Lemons on Gingham');
  assert.equal(PRINTS[8].title, 'Daisies in Stripes');
  assert.equal(clampQty(0), 1);
  assert.equal(clampQty(15), 9);

  let items = addToBag([], PRINTS[0], {
    paper: 'Art Paper',
    size: '16.5 × 23.4" (A2)',
    signature: 'Unsigned',
    frame: 'Unframed',
    qty: 1,
  }).nextItems;
  assert.equal(getBagCount(items), 1);
  assert.equal(getBagSubtotal(items), 60);

  // Adding matching line merges qty
  items = addToBag(items, PRINTS[0], {
    paper: 'Art Paper',
    size: '16.5 × 23.4" (A2)',
    signature: 'Unsigned',
    frame: 'Unframed',
    qty: 2,
  }).nextItems;
  assert.equal(items.length, 1);
  assert.equal(getBagCount(items), 3);
  assert.equal(getBagSubtotal(items), 180);

  // Decrement and remove
  items = updateLineQty(items, items[0].key, -2);
  assert.equal(getBagCount(items), 1);
  items = removeLine(items, items[0].key);
  assert.equal(items.length, 0);
  assert.equal(formatPrice(60, 'USD'), '$ 60.00');
});
