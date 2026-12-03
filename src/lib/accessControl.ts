export type UserRole = 'athlete' | 'scout' | 'guardian' | 'admin';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

export interface ViewerContext {
  userId: number | null;
  role: UserRole;
  scoutVerificationStatus?: VerificationStatus | null;
  scoutSpecializedSports?: string[];
}

export interface AthletePrivacyTarget {
  athleteUserId: number;
  sport: string;
  requireManualApproval: boolean;
}

export interface PiiAccessDecision {
  allowed: boolean;
  reason:
    | 'self'
    | 'verified_same_sport_open'
    | 'verified_same_sport_approved'
    | 'manual_approval_required'
    | 'pending_approval'
    | 'request_rejected'
    | 'scout_unverified'
    | 'sport_mismatch'
    | 'guardian_restricted'
    | 'unauthenticated';
  canRequestAccess: boolean;
  canDirectMessage: boolean;
}

export interface PerformanceMetricInput {
  speedTempo: number;
  explosivePower: number;
  formMechanics: number;
  agilityBalance: number;
  consistency: number;
}

export const SUPPORTED_SPORTS = [
  'Athletics',
  'Cricket',
  'Badminton',
  'Kabaddi',
  'Football',
] as const;

export function normalizeSport(sport: string): string {
  return sport.trim().toLowerCase();
}

export function scoutCoversSport(
  specializedSports: string[] | undefined | null,
  targetSport: string
): boolean {
  if (!specializedSports || specializedSports.length === 0) {
    return false;
  }
  const normalizedTarget = normalizeSport(targetSport);
  return specializedSports.some((s) => normalizeSport(s) === normalizedTarget);
}

/**
 * Evaluates whether a viewer is authorized to view an athlete's PII and
 * initiate Direct Messages, enforcing strict role-based & same-sport privacy rules.
 */
export function evaluateAthletePiiAccess(
  viewer: ViewerContext | null,
  athlete: AthletePrivacyTarget,
  existingRequestStatus?: AccessRequestStatus | null
): PiiAccessDecision {
  if (!viewer || viewer.userId === null) {
    return {
      allowed: false,
      reason: 'unauthenticated',
      canRequestAccess: false,
      canDirectMessage: false,
    };
  }

  // Athletes always have access to their own PII vault
  if (viewer.role === 'athlete' && viewer.userId === athlete.athleteUserId) {
    return {
      allowed: true,
      reason: 'self',
      canRequestAccess: false,
      canDirectMessage: false,
    };
  }

  // Guardians, Admins, and other Athletes NEVER have access to another athlete's PII
  if (viewer.role !== 'scout') {
    return {
      allowed: false,
      reason: 'guardian_restricted',
      canRequestAccess: false,
      canDirectMessage: false,
    };
  }

  // Scouts must be verified before viewing any PII or sending DMs
  if (viewer.scoutVerificationStatus !== 'verified') {
    return {
      allowed: false,
      reason: 'scout_unverified',
      canRequestAccess: false,
      canDirectMessage: false,
    };
  }

  // Verified scouts are strictly limited to athletes within their registered sport(s)
  if (!scoutCoversSport(viewer.scoutSpecializedSports, athlete.sport)) {
    return {
      allowed: false,
      reason: 'sport_mismatch',
      canRequestAccess: false,
      canDirectMessage: false,
    };
  }

  // If the athlete requires manual approval, verify explicit grant status
  if (athlete.requireManualApproval) {
    if (existingRequestStatus === 'approved') {
      return {
        allowed: true,
        reason: 'verified_same_sport_approved',
        canRequestAccess: false,
        canDirectMessage: true,
      };
    }
    if (existingRequestStatus === 'pending') {
      return {
        allowed: false,
        reason: 'pending_approval',
        canRequestAccess: false,
        canDirectMessage: false,
      };
    }
    if (existingRequestStatus === 'rejected') {
      return {
        allowed: false,
        reason: 'request_rejected',
        canRequestAccess: false,
        canDirectMessage: false,
      };
    }
    return {
      allowed: false,
      reason: 'manual_approval_required',
      canRequestAccess: true,
      canDirectMessage: false,
    };
  }

  // Open to verified same-sport scouts
  return {
    allowed: true,
    reason: 'verified_same_sport_open',
    canRequestAccess: false,
    canDirectMessage: true,
  };
}

/**
 * Filters athlete discovery lists according to role-based same-sport discovery rules.
 * Scouts strictly see athletes in their registered sport(s).
 * Guardians, Athletes, and Admins can browse across all sports.
 */
export function filterAthletesForViewer<T extends { sport: string }>(
  athletes: T[],
  viewer: ViewerContext | null
): T[] {
  if (!viewer || viewer.role !== 'scout') {
    return athletes;
  }
  const sports = viewer.scoutSpecializedSports ?? [];
  if (sports.length === 0) {
    return [];
  }
  return athletes.filter((athlete) => scoutCoversSport(sports, athlete.sport));
}

/**
 * Computes a weighted overall scouting index (0–100) from the 5 biomechanical sub-scores.
 */
export function computeOverallPerformanceIndex(metrics: PerformanceMetricInput): number {
  const clamp = (n: number) => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
  const weighted =
    clamp(metrics.speedTempo) * 0.24 +
    clamp(metrics.explosivePower) * 0.22 +
    clamp(metrics.formMechanics) * 0.24 +
    clamp(metrics.agilityBalance) * 0.16 +
    clamp(metrics.consistency) * 0.14;
  return Math.round(weighted * 10) / 10;
}

/**
 * Validates that a user-supplied image or media URL uses a safe scheme (relative asset, https, or image data URI).
 */
export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (/^https:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}
