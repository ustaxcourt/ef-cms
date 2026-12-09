import { clearStaleMessageModalStateAction } from './clearStaleMessageModalStateAction';
import { runAction } from '@web-client/presenter/test.cerebral';

describe('clearStaleMessageModalStateAction', () => {
  it('clears the validation errors, the validation flag and the add document form flag left by a previous message modal', async () => {
    const result = await runAction(clearStaleMessageModalStateAction, {
      state: {
        screenMetadata: {
          otherKey: 'keep me',
          showAddDocumentForm: true,
        },
        showValidation: true,
        validationErrors: {
          message: 'Enter a message',
          subject: 'Enter a subject',
        },
      },
    });

    expect(result.state.validationErrors).toEqual({});
    expect(result.state.showValidation).toEqual(false);
    expect(result.state.screenMetadata).toEqual({ otherKey: 'keep me' });
  });
});
