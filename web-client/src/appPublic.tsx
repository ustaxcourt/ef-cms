import './tailwind.css';
import './index.scss';

import '../../node_modules/@fortawesome/fontawesome-svg-core/styles.css';

import { AppComponentPublic } from './views/AppComponentPublic';
import { Container } from '@cerebral/react';
import { ErrorBoundary } from './views/ErrorBoundary';
import { createForceRefreshCallback } from '@web-client/presenter/utilities/createForceRefreshCallback';
import { initializeRealUserMonitoring } from '@web-client/providers/realUserMonitoring';
import type { ClientPublicApplicationContext } from './applicationContextPublic';
import {
  back,
  createObjectURL,
  externalRoute,
  revokeObjectURL,
  route,
  router,
} from './routerPublic';

// Icons - Solid
import { faArrowAltCircleLeft as faArrowAltCircleLeftSolid } from '@fortawesome/free-solid-svg-icons/faArrowAltCircleLeft';
import { faCheckCircle } from '@fortawesome/free-solid-svg-icons/faCheckCircle';
import { faChevronUp } from '@fortawesome/free-solid-svg-icons/faChevronUp';
import { faCopy } from '@fortawesome/free-regular-svg-icons/faCopy';
import { faCopy as faCopySolid } from '@fortawesome/free-solid-svg-icons/faCopy';
import { faEnvelope as faEnvelopeSolid } from '@fortawesome/free-solid-svg-icons/faEnvelope';
import { faFileAlt as faFileAltSolid } from '@fortawesome/free-solid-svg-icons/faFileAlt';
import { faFilePdf } from '@fortawesome/free-solid-svg-icons/faFilePdf';
import { faInfoCircle } from '@fortawesome/free-solid-svg-icons/faInfoCircle';
import { faLock } from '@fortawesome/free-solid-svg-icons/faLock';
import { faLongArrowAltUp } from '@fortawesome/free-solid-svg-icons/faLongArrowAltUp';
import { faPhone } from '@fortawesome/free-solid-svg-icons/faPhone';
import { faPrint } from '@fortawesome/free-solid-svg-icons/faPrint';
import { faScaleBalanced } from '@fortawesome/free-solid-svg-icons/faScaleBalanced';
import { faSearch } from '@fortawesome/free-solid-svg-icons/faSearch';
import { faSort } from '@fortawesome/free-solid-svg-icons/faSort';
import { faSync } from '@fortawesome/free-solid-svg-icons/faSync';
import { faTimesCircle } from '@fortawesome/free-solid-svg-icons/faTimesCircle';

// Icons - Regular
import { GlobalModalWrapper } from '@web-client/views/GlobalModalWrapper';
import { createRoot } from 'react-dom/client';
import { faArrowAltCircleLeft as faArrowAltCircleLeftRegular } from '@fortawesome/free-regular-svg-icons/faArrowAltCircleLeft';
import { faExchangeAlt } from '@fortawesome/free-solid-svg-icons/faExchangeAlt';
import { faExclamation } from '@fortawesome/free-solid-svg-icons/faExclamation';
import { faExclamationCircle } from '@fortawesome/free-solid-svg-icons/faExclamationCircle';
import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons/faExclamationTriangle';
import { faLink } from '@fortawesome/free-solid-svg-icons/faLink';
import { faLongArrowAltDown } from '@fortawesome/free-solid-svg-icons/faLongArrowAltDown';
import { faTimes } from '@fortawesome/free-solid-svg-icons/faTimes';
import { faTimesCircle as faTimesCircleRegular } from '@fortawesome/free-regular-svg-icons/faTimesCircle';
import { faUser } from '@fortawesome/free-regular-svg-icons/faUser';
import { isFunction, mapValues } from 'lodash';
import { library } from '@fortawesome/fontawesome-svg-core';
import { presenter } from './presenter/presenter-public';
import App, { ModuleDefinition } from 'cerebral';
import React from 'react';

import { faFile } from '@fortawesome/free-solid-svg-icons/faFile';
import { faGavel } from '@fortawesome/free-solid-svg-icons/faGavel';
import { faHandPaper } from '@fortawesome/free-solid-svg-icons';

/**
 * Instantiates the Cerebral app with React
 */
const appPublic = {
  initialize: async (
    applicationContext: ClientPublicApplicationContext,
    debugTools: Record<string, unknown>,
  ): Promise<void> => {
    initializeRealUserMonitoring();
    const withAppContextDecorator = (f, context) => {
      return get => f(get, context || applicationContext);
    };

    // decorate all computed functions so they receive applicationContext as second argument ('get' is first)
    presenter.state = mapValues(presenter.state, value => {
      if (isFunction(value)) {
        return withAppContextDecorator(value, applicationContext);
      }
      return value;
    });

    library.add(
      faArrowAltCircleLeftRegular,
      faArrowAltCircleLeftSolid,
      faCheckCircle,
      faChevronUp,
      faCopy,
      faCopySolid,
      faEnvelopeSolid,
      faExchangeAlt,
      faExclamation,
      faExclamationCircle,
      faExclamationTriangle,
      faFileAltSolid,
      faFilePdf,
      faFile,
      faInfoCircle,
      faLink,
      faLink,
      faLock,
      faLongArrowAltDown,
      faLongArrowAltUp,
      faPhone,
      faPrint,
      faScaleBalanced,
      faSearch,
      faSort,
      faSync,
      faTimes,
      faTimesCircle,
      faTimesCircleRegular,
      faUser,
      faGavel,
      faHandPaper,
    );

    presenter.providers.applicationContext = applicationContext;

    presenter.state.constants = applicationContext.getConstants();

    const advancedSearchTab = applicationContext
      .getUseCases()
      .getItemInteractor(applicationContext, { key: 'advancedSearchTab' });

    if (advancedSearchTab) {
      presenter.state.advancedSearchTab = advancedSearchTab;
      applicationContext
        .getUseCases()
        .removeItemInteractor(applicationContext, {
          key: 'advancedSearchTab',
        });
    }

    const advancedSearchForm = applicationContext
      .getUseCases()
      .getItemInteractor(applicationContext, { key: 'advancedSearchForm' });

    if (advancedSearchForm) {
      presenter.state.advancedSearchForm = advancedSearchForm;
      applicationContext
        .getUseCases()
        .removeItemInteractor(applicationContext, {
          key: 'advancedSearchForm',
        });
    }

    presenter.providers.router = {
      back,
      createObjectURL,
      externalRoute,
      revokeObjectURL,
      route,
    };

    const cerebralApp = App(presenter as ModuleDefinition, {
      ...debugTools,
      returnSequencePromise: true,
    });

    const bootstrapState = {
      isReady: false,
    };

    applicationContext.setForceRefreshCallback(
      createForceRefreshCallback({
        bootstrapState,
        onAppUpdated: async (): Promise<void> => {
          await cerebralApp.getSequence('handleAppHasUpdatedSequence')();
        },
        reloadPage: (): void => {
          window.location.reload();
        },
      }),
    );

    const container = window.document.querySelector('#app-public');
    if (container) {
      const root = createRoot(container);

      root.render(
        <Container app={cerebralApp}>
          <ErrorBoundary>
            <>
              <AppComponentPublic />
              <GlobalModalWrapper />
            </>
          </ErrorBoundary>
          {process.env.CI && <div id="ci-environment">CI Test Environment</div>}
        </Container>,
      );
    }

    await router.initialize(cerebralApp);
    bootstrapState.isReady = true;
  },
};

export { appPublic };
