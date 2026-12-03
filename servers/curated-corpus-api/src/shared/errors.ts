// Adapted from @pocket-tools/apollo-utils 3.5.0:
// https://github.com/Pocket/apollo-utils/blob/f90011c733a4cd34506b7752b1e56fc08bb82e16/src/errorHandler/errorHandler.ts

import {
  ApolloServerErrorCode,
  unwrapResolverError,
} from '@apollo/server/errors';
import { GraphQLError, GraphQLFormattedError } from 'graphql';

// Codes Apollo Server does not define.
export enum ErrorCode {
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  UNAUTHENTICATED = 'UNAUTHENTICATED',
}

/**
 * Pass deliberate GraphQL errors through, and replace anything else with a
 * generic internal error so that internal details don't reach clients.
 */
export function errorHandler(
  formattedError: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  if (unwrapResolverError(error) instanceof GraphQLError) {
    return formattedError;
  }

  return {
    message: 'Internal server error',
    locations: formattedError.locations,
    path: formattedError.path,
    extensions: { code: ApolloServerErrorCode.INTERNAL_SERVER_ERROR },
  };
}

export class UserInputError extends GraphQLError {
  constructor(message: string) {
    super(message, {
      extensions: { code: ApolloServerErrorCode.BAD_USER_INPUT },
    });
  }
}

export class AuthenticationError extends GraphQLError {
  constructor(message: string) {
    super(message, { extensions: { code: ErrorCode.UNAUTHENTICATED } });
  }
}

export class ForbiddenError extends GraphQLError {
  constructor(message: string) {
    super(message, { extensions: { code: ErrorCode.FORBIDDEN } });
  }
}

export class NotFoundError extends GraphQLError {
  constructor(message: string) {
    super(`Error - Not Found: ${message}`, {
      extensions: { code: ErrorCode.NOT_FOUND },
    });
  }
}
