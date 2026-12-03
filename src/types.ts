import type { PiiAccessDecision, UserRole, VerificationStatus } from './lib/accessControl';

export interface JointAngleMetric {
  label: string;
  value: number;
  benchmark: number;
  unit: string;
}

export interface TrialAnalysisMetrics {
  overallIndex: number;
  speedTempo: number;
  explosivePower: number;
  formMechanics: number;
  agilityBalance: number;
  consistency: number;
  summary: string;
  keyFindings: string[];
  recommendedDrills: string[];
  jointAngles: JointAngleMetric[];
  analyzerModel: string;
}

export interface AthleteMedal {
  id: number;
  athleteProfileId: number;
  title: string;
  competition: string;
  tier: string;
  year: number;
  certificateUrl: string | null;
}

export interface PerformanceTrial {
  id: number;
  athleteProfileId: number;
  title: string;
  drillType: string;
  videoUrl: string | null;
  thumbnailUrl: string | null;
  recordedDate: string;
  metricsJson: TrialAnalysisMetrics;
}

export interface AthletePiiData {
  fullAddress: string;
  phoneNumber: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface AthleteSummary {
  id: number;
  userId: number;
  fullName: string;
  avatarUrl: string | null;
  sport: string;
  position: string;
  age: number;
  region: string;
  heightCm: number | null;
  bio: string;
  achievements: string[];
  coverImageUrl: string | null;
  requireManualApproval: boolean;
  medalCount: number;
  trialCount: number;
  latestIndex: number | null;
  latestMetrics: TrialAnalysisMetrics | null;
}

export interface AthleteDossier {
  id: number;
  userId: number;
  fullName: string;
  avatarUrl: string | null;
  sport: string;
  position: string;
  age: number;
  region: string;
  heightCm: number | null;
  bio: string;
  achievements: string[];
  coverImageUrl: string | null;
  requireManualApproval: boolean;
  medals: AthleteMedal[];
  trials: PerformanceTrial[];
  piiAccess: PiiAccessDecision;
  pii: AthletePiiData | null;
}

export interface ScoutSession {
  id: number;
  scoutProfileId: number;
  title: string;
  sport: string;
  sessionDate: string;
  location: string;
  athletesEvaluated: number;
  athletesSelected: number;
  featuredStudentName: string;
  featuredPerformance: string;
  summary: string;
  imageUrl: string | null;
}

export interface ScoutPortfolio {
  id: number;
  userId: number;
  fullName: string;
  email?: string;
  avatarUrl: string | null;
  organization: string;
  specializedSports: string[];
  licenseNumber: string;
  academyId: string;
  credentialNotes: string;
  verificationStatus: VerificationStatus;
  currentlyTrainingCount: number;
  totalTrainedCount: number;
  bio: string;
  region: string;
  sessions: ScoutSession[];
}

export interface CurrentUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl: string | null;
  isSeed: boolean;
  athleteProfile: {
    id: number;
    sport: string;
    position: string;
    age: number;
    region: string;
    heightCm: number | null;
    bio: string;
    achievements: string[];
    coverImageUrl: string | null;
    requireManualApproval: boolean;
  } | null;
  scoutProfile: {
    id: number;
    organization: string;
    specializedSports: string[];
    licenseNumber: string;
    academyId: string;
    credentialNotes: string;
    verificationStatus: VerificationStatus;
    currentlyTrainingCount: number;
    totalTrainedCount: number;
    bio: string;
    region: string;
  } | null;
}

export interface IncomingAccessRequest {
  id: number;
  status: 'pending' | 'approved' | 'rejected';
  message: string;
  createdAt: string;
  scoutProfileId: number;
  scoutUserId: number;
  scoutName: string;
  organization: string;
  licenseNumber: string;
  specializedSports: string[];
  currentlyTrainingCount: number;
  totalTrainedCount: number;
}

export interface DirectMessageItem {
  id: number;
  athleteUserId: number;
  scoutUserId: number;
  senderUserId: number;
  body: string;
  createdAt: string;
  athleteName: string;
  scoutName: string;
  senderName: string;
}

export type ActiveView =
  | 'discovery'
  | 'scouts'
  | 'messages'
  | 'athlete-studio'
  | 'scout-studio'
  | 'admin-queue';
