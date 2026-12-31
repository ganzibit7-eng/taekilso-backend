'use strict';

// Error messages, SDK responses and even arbitrary code strings can include user data.
// Preserve only fixed operational categories and standard numeric gRPC status codes.
const known = new Set([
  'auth/id-token-expired', 'auth/id-token-revoked', 'auth/invalid-id-token',
  'auth/argument-error', 'auth/user-disabled', 'auth/user-not-found',
  'auth/invalid-credential', 'app/invalid-credential', 'app/invalid-app-options',
  'ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED', 'ENOTFOUND', 'ABORT_ERR',
  'UNAUTHORIZED', 'FORBIDDEN', 'PERMISSION_DENIED', 'RESOURCE_EXHAUSTED',
  'DEADLINE_EXCEEDED', 'UNAVAILABLE', 'AI_UPSTREAM_ERROR',
  'AI_EVIDENCE_VALIDATION_FAILED', 'AI_TIMEOUT', 'GENERATION_FAILED'
]);
module.exports = function safeLogCode(error) {
  const code = error?.code;
  if (known.has(code)) return code;
  if (Number.isInteger(code) && code >= 1 && code <= 16) return 'grpc-' + code;
  return error?.name === 'AbortError' ? 'ABORT_ERR' : 'INTERNAL';
};
