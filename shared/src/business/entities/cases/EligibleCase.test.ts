import { CASE_TYPES_MAP, PROCEDURE_TYPES_MAP } from '../EntityConstants';
import { Case } from './Case';
import { EligibleCase } from './EligibleCase';
import { MOCK_CASE_WITH_SECONDARY_OTHERS } from '../../../test/mockCase';
import { MOCK_COMPLEX_CASE } from '../../../test/mockComplexCase';

describe('EligibleCase', () => {
  it('allowlists the fields set within the entity, removing those not defined', () => {
    const eligibleCase = new EligibleCase(MOCK_CASE_WITH_SECONDARY_OTHERS);

    expect(eligibleCase.getFormattedValidationErrors()).toBe(null);
    expect((eligibleCase as any).docketEntries).toBeUndefined();
    expect(eligibleCase.irsPractitioners!.length).toEqual(0);
  });

  it('retains irsPractitioners and privatePractitioners', () => {
    const eligibleCase = new EligibleCase(MOCK_COMPLEX_CASE);

    expect(eligibleCase.irsPractitioners!.length).toBeTruthy();
    expect(eligibleCase.privatePractitioners!.length).toEqual(0);
  });

  it('creates the docketNumberWithSuffix field correctly', () => {
    const eligibleCase = new EligibleCase({
      ...MOCK_CASE_WITH_SECONDARY_OTHERS,
      docketNumberSuffix: 'S',
    });

    expect(eligibleCase.getFormattedValidationErrors()).toBe(null);
    expect(eligibleCase.docketNumberWithSuffix).toBe('109-19S');
  });

  it('should retain isStjEligible when present on the raw case', () => {
    const eligibleCase = new EligibleCase({
      ...MOCK_CASE_WITH_SECONDARY_OTHERS,
      isStjEligible: true,
    });

    expect(eligibleCase.isStjEligible).toBe(true);
  });

  it('should retain isStjEligible false when explicitly set on the raw case', () => {
    const eligibleCase = new EligibleCase({
      ...MOCK_CASE_WITH_SECONDARY_OTHERS,
      isStjEligible: false,
    });

    expect(eligibleCase.isStjEligible).toBe(false);
  });

  it('should compute isStjEligible when isStjEligible is undefined on the raw case', () => {
    const eligibleCase = new EligibleCase(MOCK_CASE_WITH_SECONDARY_OTHERS);

    expect(eligibleCase.isStjEligible).toBe(
      Case.isStjEligible(MOCK_CASE_WITH_SECONDARY_OTHERS),
    );
  });

  it('should compute isStjEligible when isStjEligible is null on the raw case', () => {
    const eligibleCase = new EligibleCase({
      ...MOCK_CASE_WITH_SECONDARY_OTHERS,
      isStjEligible: null,
    });

    expect(eligibleCase.isStjEligible).toBe(
      Case.isStjEligible(MOCK_CASE_WITH_SECONDARY_OTHERS),
    );
  });

  it('should compute isStjEligible as false when null on raw case and case does not meet criteria', () => {
    const rawCase = {
      ...MOCK_CASE_WITH_SECONDARY_OTHERS,
      caseType: CASE_TYPES_MAP.innocentSpouse,
      isStjEligible: null,
      procedureType: PROCEDURE_TYPES_MAP.regular,
    };
    const eligibleCase = new EligibleCase(rawCase);

    expect(eligibleCase.isStjEligible).toBe(false);
  });
});
