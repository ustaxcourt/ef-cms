import {
  SESSION_TYPES,
  TRIAL_SESSION_PROCEEDING_TYPES,
} from '@shared/business/entities/EntityConstants';
import { TrialCalendar } from '@shared/business/utilities/pdfGenerator/documentTemplates/TrialCalendar';
import { STJ_ELIGIBLE_TEXT } from '@web-client/ustc-ui/Icon/CaseIcons';
import { applicationContext } from '../../test/createTestApplicationContext';
import { generateAndVerifyPdfDiff } from './generateAndVerifyPdfDiff';
import { trialCalendar } from './trialCalendar';
import React from 'react';
import ReactDOM from 'react-dom/server';

describe('trialCalendar', () => {
  it('should not render STJ eligibility markup in the case table HTML', () => {
    const html = ReactDOM.renderToString(
      React.createElement(TrialCalendar, {
        cases: [
          {
            caseTitle: 'Test Petitioner',
            docketNumber: '101-26',
            docketNumberWithSuffix: '101-26',
            inConsolidatedGroup: false,
            isLeadCase: false,
          },
        ],
        sessionDetail: {
          address1: '123 Some Street',
          courtReporter: 'Reporter Name',
          courthouseName: 'Test Courthouse',
          formattedCityStateZip: 'New York, NY 10108',
          irsCalendarAdministrator: 'IRS Admin',
          judge: 'Judge Name',
          notes: undefined,
          proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
          sessionType: SESSION_TYPES.regular,
          startDate: 'May 1, 2020',
          startTime: '10:00am',
          trialClerk: 'Clerky McGee',
          trialLocation: 'New York City, New York',
        },
      }),
    );

    expect(html).toContain('101-26');
    expect(html).not.toContain('scale-balanced');
    expect(html).not.toContain(STJ_ELIGIBLE_TEXT);
  });
  generateAndVerifyPdfDiff({
    fileName: 'Trial_Calendar_In_Person.pdf',
    pageNumber: 1,
    pdfGenerateFunction: () =>
      trialCalendar({
        applicationContext,
        data: {
          cases: [
            {
              caseTitle: 'Paul Simon',
              docketNumber: '123-45S',
              docketNumberWithSuffix: '123-45S',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Ben Matlock', 'Atticus Finch'],
              respondentCounsel: ['Sonny Crockett', 'Ricardo Tubbs'],
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Art Garfunkel',
              docketNumber: '234-56',
              docketNumberWithSuffix: '234-56',
              inConsolidatedGroup: true,
              isLeadCase: true,
              petitionerCounsel: ['Mick Haller'],
              respondentCounsel: ['Joy Falotico'],
              shouldIndent: undefined,
            },
            {
              calendarNotes:
                'When you`re down and troubled, And you need a helping hand.',
              caseTitle: 'Lyle Lovett',
              docketNumber: '235-56',
              docketNumberWithSuffix: '235-56',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: ['Alicia Keys', 'James Taylor'],
              respondentCounsel: ['Stevie Nicks'],
              shouldIndent: true,
            },
            {
              caseTitle: 'Bob Marley',
              docketNumber: '236-56',
              docketNumberWithSuffix: '236-56',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: ['Billy Joel'],
              shouldIndent: true,
            },
            {
              calendarNotes:
                'Tumble out of bed and I stumble to the kitchen, Pour myself a cup of ambition, And yawn and stretch and try to come to life',
              caseTitle: 'Carlos Santana',
              docketNumber: '103-22',
              docketNumberWithSuffix: '103-22L',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Bruce Springsteen', 'Dolly Parton'],
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Aretha Franklin',
              docketNumber: '110-23',
              docketNumberWithSuffix: '110-23',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
          ],
          sessionDetail: {
            address1: '123 Some Street',
            address2: 'Suite B',
            courtReporter:
              'Lois Lane\n louise.lesley.lane@super_long_email_should_wrap.gov\n Phone: (123) 456-7890',
            courthouseName: 'Test Courthouse',
            formattedCityStateZip: 'New York, NY 10108',
            irsCalendarAdministrator:
              'Alexandria Ocasio-Cortez\n alexandria.ocasio.cortez@this_email_should_wrap_too.gov \n Phone: (098) 765-4321',
            judge: 'Joseph Dredd',
            notes:
              'The one with the velour shirt is definitely looking at me funny.',
            proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
            sessionType: SESSION_TYPES.hybrid,
            startDate: 'May 1, 2020',
            startTime: '10:00am',
            trialClerk: 'Clerky McGee',
            trialLocation: 'New York City, New York',
          },
        },
      }),
    testDescription: 'generates a Trial Calendar document',
  });

  generateAndVerifyPdfDiff({
    fileName: 'Trial_Calendar_In_Person.pdf',
    pageNumber: 2,
    pdfGenerateFunction: () =>
      trialCalendar({
        applicationContext,
        data: {
          cases: [
            {
              caseTitle: 'Paul Simon',
              docketNumber: '123-45S',
              docketNumberWithSuffix: '123-45S',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Ben Matlock', 'Atticus Finch'],
              respondentCounsel: ['Sonny Crockett', 'Ricardo Tubbs'],
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Art Garfunkel',
              docketNumber: '234-56',
              docketNumberWithSuffix: '234-56',
              inConsolidatedGroup: true,
              isLeadCase: true,
              petitionerCounsel: ['Mick Haller'],
              respondentCounsel: ['Joy Falotico'],
              shouldIndent: undefined,
            },
            {
              calendarNotes:
                'When you`re down and troubled, And you need a helping hand.',
              caseTitle: 'Lyle Lovett',
              docketNumber: '235-56',
              docketNumberWithSuffix: '235-56',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: ['Alicia Keys', 'James Taylor'],
              respondentCounsel: ['Stevie Nicks'],
              shouldIndent: true,
            },
            {
              caseTitle: 'Bob Marley',
              docketNumber: '236-56',
              docketNumberWithSuffix: '236-56',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: ['Billy Joel'],
              shouldIndent: true,
            },
            {
              calendarNotes:
                'Tumble out of bed and I stumble to the kitchen, Pour myself a cup of ambition, And yawn and stretch and try to come to life',
              caseTitle: 'Carlos Santana',
              docketNumber: '103-22',
              docketNumberWithSuffix: '103-22L',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Bruce Springsteen', 'Dolly Parton'],
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Aretha Franklin',
              docketNumber: '110-23',
              docketNumberWithSuffix: '110-23',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Ziggy Marley',
              docketNumber: '111-23',
              docketNumberWithSuffix: '111-23',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
          ],
          sessionDetail: {
            address1: '123 Some Street',
            address2: 'Suite B',
            courtReporter:
              'Lois Lane\n louise.lesley.lane@super_long_email_should_wrap.gov\n Phone: (123) 456-7890',
            courthouseName: 'Test Courthouse',
            formattedCityStateZip: 'New York, NY 10108',
            irsCalendarAdministrator:
              'Alexandria Ocasio-Cortez\n alexandria.ocasio.cortez@this_email_should_wrap_too.gov \n Phone: (098) 765-4321',
            judge: 'Joseph Dredd',
            notes:
              'The one with the velour shirt is definitely looking at me funny.',
            proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
            sessionType: SESSION_TYPES.hybrid,
            startDate: 'May 1, 2020',
            startTime: '10:00am',
            trialClerk: 'Clerky McGee',
            trialLocation: 'New York City, New York',
          },
        },
      }),
    testDescription: 'generates a Trial Calendar document',
  });

  generateAndVerifyPdfDiff({
    fileName: 'Trial_Calendar_Remote.pdf',
    pageNumber: 1,
    pdfGenerateFunction: () =>
      trialCalendar({
        applicationContext,
        data: {
          cases: [
            {
              caseTitle: 'Paul Simon',
              docketNumber: '123-45S',
              docketNumberWithSuffix: '123-45S',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Ben Matlock', 'Atticus Finch'],
              respondentCounsel: ['Sonny Crockett', 'Ricardo Tubbs'],
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Art Garfunkel',
              docketNumber: '234-56',
              docketNumberWithSuffix: '234-56',
              inConsolidatedGroup: true,
              isLeadCase: true,
              petitionerCounsel: ['Mick Haller'],
              respondentCounsel: ['Joy Falotico'],
              shouldIndent: undefined,
            },
            {
              calendarNotes:
                'When you`re down and troubled, And you need a helping hand.',
              caseTitle: 'Lyle Lovett',
              docketNumber: '235-56',
              docketNumberWithSuffix: '235-56',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: ['Alicia Keys', 'James Taylor'],
              respondentCounsel: ['Stevie Nicks'],
              shouldIndent: true,
            },
            {
              caseTitle: 'Bob Marley',
              docketNumber: '236-56',
              docketNumberWithSuffix: '236-56',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: ['Billy Joel'],
              shouldIndent: true,
            },
            {
              calendarNotes:
                'Tumble out of bed and I stumble to the kitchen, Pour myself a cup of ambition, And yawn and stretch and try to come to life',
              caseTitle: 'Carlos Santana',
              docketNumber: '103-22',
              docketNumberWithSuffix: '103-22L',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Bruce Springsteen', 'Dolly Parton'],
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Aretha Franklin',
              docketNumber: '110-23',
              docketNumberWithSuffix: '110-23',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
          ],
          sessionDetail: {
            address1: '123 Some Street',
            address2: 'Suite B',
            chambersPhoneNumber: '123-456-7890',
            courtReporter:
              'Lois Lane\n louise.lesley.lane@super_long_email_should_wrap.gov\n Phone: (123) 456-7890',
            courthouseName: 'Test Courthouse',
            formattedCityStateZip: 'New York, NY 10108',
            irsCalendarAdministrator:
              'Alexandria Ocasio-Cortez\n alexandria.ocasio.cortez@this_email_should_wrap_too.gov \n Phone: (098) 765-4321',
            joinPhoneNumber: '123-456-7890',
            judge: 'Joseph Dredd',
            meetingId: 'MEETING ID 1',
            notes:
              'The one with the velour shirt is definitely looking at me funny.',
            password: 'Password 1',
            proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.remote,
            sessionType: SESSION_TYPES.hybrid,
            startDate: 'May 1, 2020',
            startTime: '10:00am',
            trialClerk: 'Clerky McGee',
            trialLocation: 'New York City, New York',
          },
        },
      }),
    testDescription: 'generates a Trial Calendar document',
  });

  generateAndVerifyPdfDiff({
    fileName: 'Trial_Calendar_Remote.pdf',
    pageNumber: 2,
    pdfGenerateFunction: () =>
      trialCalendar({
        applicationContext,
        data: {
          cases: [
            {
              caseTitle: 'Paul Simon',
              docketNumber: '123-45S',
              docketNumberWithSuffix: '123-45S',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Ben Matlock', 'Atticus Finch'],
              respondentCounsel: ['Sonny Crockett', 'Ricardo Tubbs'],
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Art Garfunkel',
              docketNumber: '234-56',
              docketNumberWithSuffix: '234-56',
              inConsolidatedGroup: true,
              isLeadCase: true,
              petitionerCounsel: ['Mick Haller'],
              respondentCounsel: ['Joy Falotico'],
              shouldIndent: undefined,
            },
            {
              calendarNotes:
                'When you`re down and troubled, And you need a helping hand.',
              caseTitle: 'Lyle Lovett',
              docketNumber: '235-56',
              docketNumberWithSuffix: '235-56',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: ['Alicia Keys', 'James Taylor'],
              respondentCounsel: ['Stevie Nicks'],
              shouldIndent: true,
            },
            {
              caseTitle: 'Bob Marley',
              docketNumber: '236-56',
              docketNumberWithSuffix: '236-56',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: ['Billy Joel'],
              shouldIndent: true,
            },
            {
              calendarNotes:
                'Tumble out of bed and I stumble to the kitchen, Pour myself a cup of ambition, And yawn and stretch and try to come to life',
              caseTitle: 'Carlos Santana',
              docketNumber: '103-22',
              docketNumberWithSuffix: '103-22L',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Bruce Springsteen', 'Dolly Parton'],
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Aretha Franklin',
              docketNumber: '110-23',
              docketNumberWithSuffix: '110-23',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
            {
              caseTitle: 'Ziggy Marley',
              docketNumber: '111-23',
              docketNumberWithSuffix: '111-23',
              inConsolidatedGroup: true,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
          ],
          sessionDetail: {
            address1: '123 Some Street',
            address2: 'Suite B',
            chambersPhoneNumber: '123-456-7890',
            courtReporter:
              'Lois Lane\n louise.lesley.lane@super_long_email_should_wrap.gov\n Phone: (123) 456-7890',
            courthouseName: 'Test Courthouse',
            formattedCityStateZip: 'New York, NY 10108',
            irsCalendarAdministrator:
              'Alexandria Ocasio-Cortez\n alexandria.ocasio.cortez@this_email_should_wrap_too.gov \n Phone: (098) 765-4321',
            joinPhoneNumber: '123-456-7890',
            judge: 'Joseph Dredd',
            meetingId: 'MEETING ID 1',
            notes:
              'The one with the velour shirt is definitely looking at me funny.',
            password: 'Password 1',
            proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.remote,
            sessionType: SESSION_TYPES.hybrid,
            startDate: 'May 1, 2020',
            startTime: '10:00am',
            trialClerk: 'Clerky McGee',
            trialLocation: 'New York City, New York',
          },
        },
      }),
    testDescription: 'generates a Trial Calendar document',
  });

  generateAndVerifyPdfDiff({
    fileName: 'Trial_Calendar_No_Session_Notes.pdf',
    pageNumber: 1,
    pdfGenerateFunction: () =>
      trialCalendar({
        applicationContext,
        data: {
          cases: [
            {
              caseTitle: 'Paul Simon',
              docketNumber: '123-45S',
              docketNumberWithSuffix: '123-45S',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Ben Matlock', 'Atticus Finch'],
              respondentCounsel: ['Sonny Crockett', 'Ricardo Tubbs'],
            },
            {
              caseTitle: 'Art Garfunkel',
              docketNumber: '234-56',
              docketNumberWithSuffix: '234-56',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Mick Haller'],
              respondentCounsel: ['Joy Falotico'],
            },
          ],
          sessionDetail: {
            address1: '123 Some Street',
            address2: 'Suite B',
            courtReporter:
              'Lois Lane\n louise.lesley.lane@super_long_email_should_wrap.gov\n Phone: (123) 456-7890',
            courthouseName: 'Test Courthouse',
            formattedCityStateZip: 'New York, NY 10108',
            irsCalendarAdministrator:
              'Alexandria Ocasio-Cortez\n alexandria.ocasio.cortez@this_email_should_wrap_too.gov \n Phone: (098) 765-4321',
            judge: 'Joseph Dredd',
            notes: undefined,
            proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.inPerson,
            sessionType: SESSION_TYPES.hybrid,
            startDate: 'May 1, 2020',
            startTime: '10:00am',
            trialClerk: 'Clerky McGee',
            trialLocation: 'New York City, New York',
          },
        },
      }),
    testDescription: 'generates a Trial Calendar document',
  });

  generateAndVerifyPdfDiff({
    fileName: 'Trial_Calendar_Reporting.pdf',
    pageNumber: 1,
    pdfGenerateFunction: () =>
      trialCalendar({
        applicationContext,
        data: {
          cases: [
            {
              caseTitle: 'Paul Simon',
              docketNumber: '123-45S',
              docketNumberWithSuffix: '123-45S',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: ['Ben Matlock', 'Atticus Finch'],
              respondentCounsel: ['Sonny Crockett', 'Ricardo Tubbs'],
              shouldIndent: undefined,
            },
            {
              calendarNotes: 'Manually added to the Reporting calendar.',
              caseTitle: 'Aretha Franklin',
              docketNumber: '110-23',
              docketNumberWithSuffix: '110-23',
              inConsolidatedGroup: false,
              isLeadCase: false,
              petitionerCounsel: undefined,
              respondentCounsel: undefined,
              shouldIndent: undefined,
            },
          ],
          sessionDetail: {
            courtReporter: 'Not assigned',
            formattedCityStateZip: '',
            irsCalendarAdministrator: '',
            irsCalendarAdministratorInfo: {
              email: 'alexandria.ocasio.cortez@this_email_should_wrap_too.gov',
              name: 'Alexandria Ocasio-Cortez',
              phone: '(098) 765-4321',
            },
            judge: 'Joseph Dredd',
            notes: 'Pretrial memoranda are due on the date shown above.',
            proceedingType: TRIAL_SESSION_PROCEEDING_TYPES.reporting,
            sessionType: SESSION_TYPES.regular,
            startDate: 'May 18, 2026',
            startTime: '',
            trialClerk: 'Not assigned',
            trialLocation: 'Mobile, Alabama',
          },
        },
      }),
    testDescription:
      'generates a Trial Calendar document for a Reporting session with an empty Reporting card and only the Judge and IRS Calendar Admin assignments',
  });
});
