const test = require('node:test');
const assert = require('node:assert/strict');
const { slugify } = require('../src/slug');

test('lowercases and joins words with hyphens', () => {
  assert.equal(slugify('Docker Build Stuck'), 'docker-build-stuck');
});

test('strips punctuation and collapses runs', () => {
  assert.equal(slugify('RabbitMQ: unacked  messages!'), 'rabbitmq-unacked-messages');
});

test('trims leading and trailing hyphens', () => {
  assert.equal(slugify('--already-slugged--'), 'already-slugged');
});

test('drops accents instead of encoding them', () => {
  assert.equal(slugify('Café Déploiement'), 'cafe-deploiement');
});
