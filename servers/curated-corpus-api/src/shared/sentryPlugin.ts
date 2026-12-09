// Adapted from @pocket-tools/apollo-utils 3.5.0:
// https://github.com/Pocket/apollo-utils/blob/f90011c733a4cd34506b7752b1e56fc08bb82e16/src/plugins/sentryPlugin.ts

import { ApolloServerPlugin } from '@apollo/server';
import { unwrapResolverError } from '@apollo/server/errors';
import { serverLogger } from '@pocket-tools/ts-logger';
import * as Sentry from '@sentry/node';
import { GraphQLError } from 'graphql';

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
        const traceId = headers?.get('x-amzn-trace-id');
        const userId = headers?.get('userid');

        for (const err of ctx.errors) {
          // Deliberate GraphQL errors are responses to the caller, such as
          // bad input or an item that is already scheduled. As in
          // errorHandler, only other errors are server faults.
          if (unwrapResolverError(err) instanceof GraphQLError) {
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
