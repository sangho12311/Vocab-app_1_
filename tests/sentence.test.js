import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitSentence } from '../js/core/sentence.js';

test('splits around the answer', () => {
  assert.deepEqual(splitSentence('She was delighted to hear it.', 'delighted'), ['She was ', ' to hear it.']);
});

test('matches whole words only', () => {
  assert.deepEqual(splitSentence('The stars are bright tonight, on a clear night.', 'night'), ['The stars are bright tonight, on a clear ', '.']);
});

test('sentence-initial capitalized answer', () => {
  assert.deepEqual(splitSentence('Education opens doors.', 'Education'), ['', ' opens doors.']);
});

test('answers with hyphen or apostrophe', () => {
  assert.deepEqual(splitSentence("It's a well-known fact.", 'well-known'), ["It's a ", ' fact.']);
});

test('missing answer keeps the sentence', () => {
  assert.deepEqual(splitSentence('Hello there.', 'bye'), ['Hello there.', '']);
});
