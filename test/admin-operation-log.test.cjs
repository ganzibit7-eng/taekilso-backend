'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {once, EventEmitter} = require('node:events');
const {Readable} = require('node:stream');
const {createServer} = require('../server.cjs');

// Drive the actual adapter with synthetic data only. No listener, database or auth SDK.
async function exercise(route, method, {body, raw, status = 200, handler, write} = {}) {
  const lines = [];
  const server = createServer({
    writeAdminLog: write || (line => lines.push(JSON.parse(line))),
    loadHandler: () => handler || ((req, res) => res.status(status).json({message: 'private response'}))
  });
  const request = Object.assign(Readable.from([Buffer.from(raw ?? JSON.stringify(body ?? {}))]), {
    method,
    url: '/api/' + route + '?private=query',
    headers: {'content-type': 'application/json', authorization: 'Bearer private', 'x-forwarded-for': '192.0.2.10'}
  });
  const response = Object.assign(new EventEmitter(), {
    setHeader() {},
    end() {
      this.writableEnded = true;
      this.emit('finish');
      this.emit('close');
    }
  });
  const closed = once(response, 'close');
  server.emit('request', request, response);
  await closed;
  return {lines, status: response.statusCode};
}

test('admin report results contain only the allowlisted summary, even on authorization or database errors', async () => {
  for (const [status, outcome] of [[200, 'success'], [401, 'denied'], [403, 'denied'], [400, 'rejected'], [503, 'failed']]) {
    const result = await exercise('admin-report', 'GET', {status});
    assert.deepEqual(result, {status, lines: [{event: 'admin_operation', operation: 'read_report', outcome, status}]});
  }
});

test('member and direct security operations are recorded once including delegated deletion', async () => {
  const security = (req, res) => res.status(200).json({uid: req.body.uid});
  for (const [route, action, status] of [
    ['admin-user-action', 'delete_user', 200],
    ['admin-user-action', ' grant_credits ', 200],
    ['admin-user-action', 'revoke_premium', 403],
    ['admin-member-security', 'force_delete', 401],
    ['admin-member-security', 'list_bans', 200],
    ['admin-member-security', 'unban_user', 200],
    ['admin-member-security', 'retry_withdrawal', 200]
  ]) {
    const body = {action, uid: 'private', banId: 'private', identityQuery: 'private', message: 'private'};
    const handler = action === 'delete_user' ? ((req, res) => security(req, res)) : undefined;
    const result = await exercise(route, 'POST', {body, handler, status});
    assert.deepEqual(result, {status, lines: [{
      event: 'admin_operation', operation: action.trim(), outcome: status === 200 ? 'success' : 'denied', status
    }]});
  }
});

test('unrecognized actions, malformed bodies and parser errors never enter the audit log', async () => {
  for (const input of [{raw: '{private'}, {body: {action: 'delete_user\nprivate'}}, {body: {action: ['private']}}, {body: {action: 'constructor'}}]) {
    const result = await exercise('admin-user-action', 'POST', {...input, status: 400});
    assert.deepEqual(result, {status: 400, lines: [{event: 'admin_operation', operation: 'unknown', outcome: 'rejected', status: 400}]});
  }
});

test('ordinary visits, preflight and unrelated APIs produce no administrator events', async () => {
  for (const [route, method] of [['admin-report', 'POST'], ['admin-report', 'OPTIONS'], ['admin-user-action', 'OPTIONS'], ['admin-member-security', 'OPTIONS'], ['ai-chat', 'POST']]) {
    const result = await exercise(route, method, {body: {action: 'delete_user'}});
    assert.deepEqual(result.lines, []);
  }
});

test('an interrupted response is never logged as successful and a failed logger does not alter the response', async () => {
  const handler = (req, res) => res.emit('close');
  const interrupted = await exercise('admin-report', 'GET', {handler});
  assert.deepEqual(interrupted.lines, [{event: 'admin_operation', operation: 'read_report', outcome: 'interrupted', status: null}]);
  const result = await exercise('admin-report', 'GET', {write() { throw Error('private'); }});
  assert.equal(result.status, 200);
});
