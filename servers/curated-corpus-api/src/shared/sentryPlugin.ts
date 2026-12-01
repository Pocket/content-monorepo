import { ApolloServerPlugin } from '@apollo/server';
import { ApolloServerErrorCode } from '@apollo/server/errors';
import { serverLogger } from '@pocket-tools/ts-logger';
import * as Sentry from '@sentry/node';

import { ErrorCode } from './errors';

// Expected errors from bad requests or missing permissions; reporting them
// would bury real failures.
const EXPECTED_ERROR_CODES = new Set<string>([
  ErrorCode.FORBIDDEN,
  ErrorCode.NOT_FOUND,
  ErrorCode.UNAUTHENTICATED,
  ApolloServerErrorCode.BAD_REQUEST,
  ApolloServerErrorCode.BAD_USER_INPUT,
  ApolloServerErrorCode.GRAPHQL_PARSE_FAILED,
  ApolloServerErrorCode.GRAPHQL_VALIDATION_FAILED,
  ApolloServerErrorCode.OPERATION_RESOLUTION_FAILURE,
  ApolloServerErrorCode.PERSISTED_QUERY_NOT_FOUND,
  ApolloServerErrorCode.PERSISTED_QUERY_NOT_SUPPORTED,
]);

/**
 * Log and report unexpected errors from GraphQL operations to Sentry, tagged
 * with the operation and the request IDs that tie it to gateway logs.
 */
export const sentryPlugin: ApolloServerPlugin = {
  async requestDidStart() {
    return {
      async didEncounterErrors(ctx) {
        // Requests that fail before an operation is resolved, such as parse
        // errors, are client errors.
        if (!ctx.operation) {
          return;
        }

        const operationKind = ctx.operation.operation;
        const operationQuery = ctx.request.query;
        const operationVariables = JSON.stringify(ctx.request.variables);
        const headers = ctx.request.http?.headers;
        const requestId = headers?.get('x-graph-request-id');
        const traceId = headers?.get('x-amzn-trace');
        const userId = headers?.get('userid');

        for (const err of ctx.errors) {
          if (EXPECTED_ERROR_CODES.has(err.extensions.code?.toString())) {
            continue;
          }

          serverLogger.error({
            error: err,
            message: err.message,
            stack: err.stack,
          });

          Sentry.withScope((scope) => {
            scope.setTag('kind', operationKind);
            scope.setExtra('query', operationQuery);
            scope.setExtra('variables', operationVariables);
            if (requestId !== undefined) {
              scope.setTag('graphRequestId', requestId);
            }
            if (traceId !== undefined) {
              scope.setTag('traceId', traceId);
            }
            if (userId !== undefined) {
              scope.setTag('userId', userId);
            }
            if (err.path) {
              scope.addBreadcrumb({
                category: 'query-path',
                message: err.path.join(' > '),
                level: 'debug',
              });
            }
            Sentry.captureException(err);
          });
        }
      },
    };
  },
};
