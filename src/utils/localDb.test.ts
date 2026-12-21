import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJsonBackupPayload,
  formatStorageBytes,
  normalizeStoreState,
  parseJsonBackupPayload,
} from './localDb';
import type { StoreState } from '../types/store';

const sampleState: StoreState = {
  transactions: [
    {
      id: 'tx-1',
      date: '2026-12-21',
      type: 'sale',
      category: 'sarees',
      itemName: 'Banarasi Silk Saree',
      quantity: 1,
      unit: 'pcs',
      unitPrice: 2650,
      gstRate: 5,
      amount: 2650,
      paymentMode: 'cash',
      partyName: 'Walk-in Customer',
      source: 'manual',
      createdAt: '2026-12-21T10:00:00Z',
    },
  ],
  inventory: [],
  khata: [],
  sheets: [],
};

test('buildJsonBackupPayload and parseJsonBackupPayload round-trip cleanly', () => {
  const raw = JSON.stringify(buildJsonBackupPayload(sampleState));
  const parsed = parseJsonBackupPayload(raw);
  assert.equal(parsed.transactions.length, 1);
  assert.equal(parsed.transactions[0].itemName, 'Banarasi Silk Saree');
  assert.deepEqual(parsed.inventory, []);
});

test('parseJsonBackupPayload rejects invalid JSON files', () => {
  assert.throws(() => parseJsonBackupPayload('{"foo":"bar"}'));
});

test('normalizeStoreState fills missing slices from fallback', () => {
  const result = normalizeStoreState({ inventory: [] }, sampleState);
  assert.equal(result.transactions.length, 1);
  assert.deepEqual(result.inventory, []);
});

test('formatStorageBytes formats bytes cleanly', () => {
  assert.equal(formatStorageBytes(null), '—');
  assert.equal(formatStorageBytes(512), '512 B');
  assert.equal(formatStorageBytes(2048), '2.0 KB');
  assert.equal(formatStorageBytes(2.5 * 1024 * 1024), '2.5 MB');
});
