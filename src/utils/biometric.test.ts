import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyBiometricError } from './biometric.ts';

test('classifyBiometricError treats user dismissal as cancelled', () => {
  assert.equal(classifyBiometricError({ name: 'NotAllowedError' }), 'cancelled');
  assert.equal(classifyBiometricError({ name: 'AbortError' }), 'cancelled');
});

test('classifyBiometricError falls back to unavailable for unsupported or blocked APIs', () => {
  assert.equal(classifyBiometricError({ name: 'NotSupportedError' }), 'unavailable');
  assert.equal(classifyBiometricError({ name: 'SecurityError' }), 'unavailable');
  assert.equal(classifyBiometricError(new Error('No platform authenticator')), 'unavailable');
  assert.equal(classifyBiometricError(null), 'unavailable');
});
