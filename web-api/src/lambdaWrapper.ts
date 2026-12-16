import { ServerApplicationContext } from '@web-api/applicationContext';
import {
  EXPOSED_RESPONSE_HEADERS,
  X_DEPLOYMENT_TIMESTAMP,
  X_TERMINAL_USER,
} from '@shared/utils/headers';
import { UnknownAuthUser } from '@shared/business/entities/authUser/AuthUser';
import { get } from 'lodash';
import { getCurrentInvoke } from '@codegenie/serverless-express';
import { UnauthorizedError } from '@web-api/errors/errors';
import {
  getUserFromAuthHeader,
  sendError,
} from '@web-api/middleware/apiGatewayHelper';
import { isPublicSiteRequest } from '@web-api/middleware/publicDataSanitizer';

export const getHeaderOverride = (): Record<string, string> => {
  return {
    'Access-Control-Expose-Headers': EXPOSED_RESPONSE_HEADERS.join(', '),
    'Cache-Control': 'max-age=0, private, no-cache, no-store, must-revalidate',
    'Content-Type': 'application/json',
    Pragma: 'no-cache',
    Vary: 'Authorization',
    'X-Content-Type-Options': 'nosniff',
    ...(process.env.DEPLOYMENT_TIMESTAMP
      ? { [X_DEPLOYMENT_TIMESTAMP]: process.env.DEPLOYMENT_TIMESTAMP }
      : {}),
  };
};

const defaultOptions: {
  isAsync?: boolean;
  isAsyncSync?: boolean;
} = {};

export const lambdaWrapper = (
  lambda: (awsEvent: any, user?: UnknownAuthUser) => any,
  options = defaultOptions,
  applicationContext?: ServerApplicationContext,
) => {
  return async (req, res) => {
    // 'shouldMimicApiGatewayAsyncEndpoint' flag is set to mimic how API gateway async endpoints work locally.
    // When an async endpoint invoked in API gateway, the service immediately returns a 204 response with no body.
    // This behavior causes discrepancies between how these endpoints behave locally vs in a deployed AWS environment.
    const shouldMimicApiGatewayAsyncEndpoint =
      (options.isAsync || options.isAsyncSync) &&
      process.env.NODE_ENV != 'production';

    // If you'd like to test the terminal user functionality locally, make this boolean true
    const { event: currentInvokeEvent } = getCurrentInvoke();
    const isTerminalUser =
      get(currentInvokeEvent, 'requestContext.authorizer.isTerminalUser') ===
      'true';

    const event = {
      headers: req.headers,
      httpMethod: req.method,
      isTerminalUser,
      path: req.path,
      pathParameters: req.params,
      queryStringParameters: {
        ...currentInvokeEvent.queryStringParameters,
        ...req.query,
      },
    };

    let user: UnknownAuthUser = undefined;
    let authErrorResponse: ReturnType<typeof sendError> | undefined;
    if (!isPublicSiteRequest(event)) {
      try {
        user = getUserFromAuthHeader(event);
      } catch (error) {
        if (!(error instanceof UnauthorizedError)) {
          throw error;
        }
        authErrorResponse = sendError(error);
      }
    }

    if (shouldMimicApiGatewayAsyncEndpoint) {
      // we return immediately before we try running the lambda because that is how
      // the api gateway works with async endpoints.
      res.status(204).send('');
    }

    const response =
      authErrorResponse ??
      (await lambda(
        {
          ...event,
          body: JSON.stringify(req.body),
          logger: req.locals.logger,
        },
        user,
      ));

    const { asyncsyncid } = req.headers;

    if (options.isAsyncSync && asyncsyncid && applicationContext && user) {
      try {
        const fullResponse = {
          ...response,
          body: response.body ? JSON.parse(response.body) : response.body,
        };
        const responseString = JSON.stringify(fullResponse);
        await applicationContext.getNotificationGateway().saveRequestResponse({
          responseString,
          requestId: asyncsyncid,
          userId: user.userId,
        });
      } catch (errorAsyncSync) {
        console.log('Error: async sync if condition', errorAsyncSync);
      }
    }

    if (shouldMimicApiGatewayAsyncEndpoint) {
      // api gateway async endpoints do not care about the headers returned after we
      // run the lambda; therefore, we do nothing here.
      return;
    }

    res.status(parseInt(response.statusCode));

    res.set({
      ...response.headers,
      [X_TERMINAL_USER]: isTerminalUser,
      ...getHeaderOverride(),
    });

    if (
      ['application/pdf', 'text/html'].includes(
        response.headers['Content-Type'],
      )
    ) {
      res.set('Content-Type', response.headers['Content-Type']);
      res.send(response.body);
    } else if (response.headers['Content-Type'] === 'application/json') {
      res.send(JSON.parse(response.body || 'null'));
    } else if (response.headers.Location) {
      res.redirect(response.headers.Location);
    } else {
      console.log('ERROR: we do not support this return type');
    }
  };
};
