'use strict';

// Log once at the HTTP boundary. Member deletion can be delegated between handlers.
const memberActions = new Set(['grant_credits', 'revoke_credits', 'grant_premium', 'revoke_premium', 'delete_user', 'force_delete']);
const securityActions = new Set(['list_bans', 'unban_user', 'delete_user', 'force_delete', 'retry_withdrawal']);

module.exports = function watchAdminOperation(route, method, response, write = console.log) {
  const report = route === 'admin-report' && method === 'GET';
  const member = route === 'admin-user-action' && method === 'POST';
  const security = route === 'admin-member-security' && method === 'POST';
  if (!report && !member && !security) return; // Includes ordinary visitor telemetry and preflight.

  let operation = report ? 'read_report' : 'unknown';
  let recorded = false;
  function record(status) {
    if (recorded) return;
    recorded = true;
    const outcome = status === null ? 'interrupted'
      : status === 401 || status === 403 ? 'denied'
      : status >= 200 && status < 300 ? 'success'
      : status >= 500 ? 'failed' : 'rejected';
    try {
      write(JSON.stringify({event: 'admin_operation', operation, outcome, status}));
    } catch {
      // A logging error must not affect an administrator's request.
    }
  }
  response.once('finish', () => record(response.statusCode));
  response.once('close', () => record(null));
  if (report) return;
  return action => {
    if (typeof action !== 'string') return;
    const value = member ? action.trim() : action;
    if ((member ? memberActions : securityActions).has(value)) operation = value;
  };
};
