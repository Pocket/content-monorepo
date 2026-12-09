import { ApolloServer, HeaderMap } from '@apollo/server';
import * as Sentry from '@sentry/node';
import { GraphQLError } from 'graphql';

import { errorHandler, NotFoundError } from './errors';
import { sentryPlugin } from './sentryPlugin';

const mockSetTag = jest.fn();

jest.mock('@sentry/node', () => ({
  captureException: jest.fn(),
  withScope: (callback: (scope: unknown) => void) =>
    callback({
      setTag: mockSetTag,
      setExtra: jest.fn(),
      addBreadcrumb: jest.fn(),
    }),
}));

const server = new ApolloServer({
  typeDefs: 'type Query { boom: String, missing: String, conflict: String }',
  resolvers: {
    Query: {
      boom: () => {
        throw new Error('boom');
      },
      missing: () => {
        throw new NotFoundError('missing');
      },
      conflict: () => {
        throw new GraphQLError('conflict', {
          extensions: { code: 'ALREADY_SCHEDULED' },
        });
      },
    },
  },
  plugins: [sentryPlugin],
  formatError: errorHandler,
});

describe('sentryPlugin with errorHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reports and masks unexpected errors', async () => {
    const response = await server.executeOperation({
      query: '{ boom }',
      http: {
        method: 'POST',
        headers: new HeaderMap([['x-amzn-trace-id', 'Root=1-abc']]),
        search: '',
        body: undefined,
      },
    });

    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    expect(mockSetTag).toHaveBeenCalledWith('traceId', 'Root=1-abc');
    expect(response.body).toMatchObject({
      singleResult: {
        errors: [
          {
            message: 'Internal server error',
            extensions: { code: 'INTERNAL_SERVER_ERROR' },
          },
        ],
      },
    });
  });

  it('does not report expected errors', async () => {
    await server.executeOperation({ query: '{ missing conflict }' });

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});
