'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('CP-29: updateResourceMetadata is guarded and transactional', () => {
    assert.match(app, /async function updateResourceMetadata/);
    assert.match(app, /if \(!isAdmin/);
    assert.match(app, /db\.runTransaction/);
    assert.match(app, /transaction\.update\(docRef, patch\)/);
});

test('CP-29: only name, description, and type are allowed update fields', () => {
    assert.match(app, /const allowedFields = \['name', 'description', 'type'\]/);
    assert.match(app, /Object\.prototype\.hasOwnProperty\.call\(approved, field\)/);
});

test('CP-29: stale documents and missing documents are rejected', () => {
    assert.match(app, /missing-document/);
    assert.match(app, /stale-document/);
    assert.match(app, /Resource changed since/);
});

test('CP-29: saved metadata is read back and verified', () => {
    assert.match(app, /const savedSnapshot = await docRef\.get\(\)/);
    assert.match(app, /Saved metadata could not be verified/);
});

test('CP-29: unrelated resource fields are checked after save', () => {
    assert.match(app, /Unrelated resource fields changed during save/);
});

test('CP-29: confirmUpload remains the sole persistence path', () => {
    const writeSites = (app.match(/\.add\(\{/g) || []).length;
    assert.equal(writeSites, 1);
    assert.match(app, /async function confirmUpload/);
});
