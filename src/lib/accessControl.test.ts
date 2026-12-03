import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOverallPerformanceIndex,
  evaluateAthletePiiAccess,
  filterAthletesForViewer,
  isSafeMediaUrl,
} from './accessControl';

const trackAthleteManual = {
  athleteUserId: 10,
  sport: 'Athletics',
  requireManualApproval: true,
};

const trackAthleteOpen = {
  athleteUserId: 11,
  sport: 'Athletics',
  requireManualApproval: false,
};

test('Guardian is strictly blocked from viewing athlete PII even when manual approval is disabled', () => {
  const decision = evaluateAthletePiiAccess(
    { userId: 50, role: 'guardian' },
    trackAthleteOpen,
    'approved'
  );
  assert.equal(decision.allowed, false);
  assert.equal(decision.reason, 'guardian_restricted');
  assert.equal(decision.canDirectMessage, false);
  assert.equal(decision.canRequestAccess, false);
});

test('Athlete always has access to their own PII vault', () => {
  const decision = evaluateAthletePiiAccess(
    { userId: 10, role: 'athlete' },
    trackAthleteManual,
    null
  );
  assert.equal(decision.allowed, true);
  assert.equal(decision.reason, 'self');
});

test('Unverified scout cannot view PII or request access or send DMs', () => {
  const decision = evaluateAthletePiiAccess(
    {
      userId: 20,
      role: 'scout',
      scoutVerificationStatus: 'pending',
      scoutSpecializedSports: ['Athletics'],
    },
    trackAthleteOpen,
    null
  );
  assert.equal(decision.allowed, false);
  assert.equal(decision.reason, 'scout_unverified');
  assert.equal(decision.canRequestAccess, false);
  assert.equal(decision.canDirectMessage, false);
});

test('Verified scout cannot view PII of athlete outside their specialized sports', () => {
  const decision = evaluateAthletePiiAccess(
    {
      userId: 21,
      role: 'scout',
      scoutVerificationStatus: 'verified',
      scoutSpecializedSports: ['Badminton'],
    },
    trackAthleteOpen,
    'approved'
  );
  assert.equal(decision.allowed, false);
  assert.equal(decision.reason, 'sport_mismatch');
  assert.equal(decision.canDirectMessage, false);
});

test('Verified same-sport scout gets immediate PII and DM access when manual approval is off', () => {
  const decision = evaluateAthletePiiAccess(
    {
      userId: 21,
      role: 'scout',
      scoutVerificationStatus: 'verified',
      scoutSpecializedSports: ['Athletics', 'Cricket'],
    },
    trackAthleteOpen,
    null
  );
  assert.equal(decision.allowed, true);
  assert.equal(decision.reason, 'verified_same_sport_open');
  assert.equal(decision.canDirectMessage, true);
});

test('Verified same-sport scout must request and receive athlete approval when manual approval is on', () => {
  const scout = {
    userId: 21,
    role: 'scout' as const,
    scoutVerificationStatus: 'verified' as const,
    scoutSpecializedSports: ['Athletics'],
  };

  const beforeRequest = evaluateAthletePiiAccess(scout, trackAthleteManual, null);
  assert.equal(beforeRequest.allowed, false);
  assert.equal(beforeRequest.reason, 'manual_approval_required');
  assert.equal(beforeRequest.canRequestAccess, true);
  assert.equal(beforeRequest.canDirectMessage, false);

  const pendingRequest = evaluateAthletePiiAccess(scout, trackAthleteManual, 'pending');
  assert.equal(pendingRequest.allowed, false);
  assert.equal(pendingRequest.reason, 'pending_approval');
  assert.equal(pendingRequest.canRequestAccess, false);

  const approvedRequest = evaluateAthletePiiAccess(scout, trackAthleteManual, 'approved');
  assert.equal(approvedRequest.allowed, true);
  assert.equal(approvedRequest.reason, 'verified_same_sport_approved');
  assert.equal(approvedRequest.canDirectMessage, true);
});

test('Same-sport discovery strictly filters athletes for scouts while allowing guardians to view all sports', () => {
  const roster = [
    { id: 1, sport: 'Athletics' },
    { id: 2, sport: 'Cricket' },
    { id: 3, sport: 'Badminton' },
  ];

  const scoutVisible = filterAthletesForViewer(roster, {
    userId: 21,
    role: 'scout',
    scoutVerificationStatus: 'verified',
    scoutSpecializedSports: ['Athletics', 'Cricket'],
  });
  assert.deepEqual(
    scoutVisible.map((a) => a.id),
    [1, 2]
  );

  const guardianVisible = filterAthletesForViewer(roster, {
    userId: 50,
    role: 'guardian',
  });
  assert.equal(guardianVisible.length, 3);
});

test('Performance index calculation computes accurate weighted composite and clamps out-of-range inputs', () => {
  const score = computeOverallPerformanceIndex({
    speedTempo: 92,
    explosivePower: 88,
    formMechanics: 90,
    agilityBalance: 85,
    consistency: 86,
  });
  assert.equal(score, 88.7);

  const clamped = computeOverallPerformanceIndex({
    speedTempo: 150,
    explosivePower: -10,
    formMechanics: 100,
    agilityBalance: 100,
    consistency: 100,
  });
  assert.equal(clamped, 78);
});

test('Media URL validator blocks javascript: and untrusted schemes while allowing safe asset and image URIs', () => {
  assert.equal(isSafeMediaUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isSafeMediaUrl('https://example.com/cert.png'), true);
  assert.equal(isSafeMediaUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('data:text/html;base64,PHNjcmlwdD4='), false);
});
