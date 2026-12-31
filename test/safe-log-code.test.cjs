'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const safeLogCode = require('../lib/safe-log-code');

test('known SDK failures retain only their operational category', () => {
  assert.equal(safeLogCode({code:'auth/id-token-expired',message:'private'}),'auth/id-token-expired');
  assert.equal(safeLogCode({code:14,stack:'private'}),'grpc-14');
  assert.equal(safeLogCode({name:'AbortError',message:'private'}),'ABORT_ERR');
});
test('raw errors, identifiers, injected lines and unknown codes stay out of diagnostics', () => {
  for (const error of [null,undefined,new Error('private'), {code:123456789},
    {code:'sample@example.invalid'}, {code:'ETIMEDOUT\nprivate'}, {code:{uid:'private'}}]) {
    assert.equal(safeLogCode(error),'INTERNAL');
  }
  assert.equal(safeLogCode({code:'ETIMEDOUT',get message(){throw Error('must not read');}}),'ETIMEDOUT');
});
