import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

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

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull(), // 'athlete' | 'scout' | 'guardian' | 'admin'
  avatarUrl: text('avatar_url'),
  isSeed: boolean('is_seed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const athleteProfiles = pgTable('athlete_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  sport: text('sport').notNull(),
  position: text('position').notNull(),
  age: integer('age').notNull(),
  region: text('region').notNull(),
  heightCm: integer('height_cm'),
  bio: text('bio').notNull(),
  achievements: jsonb('achievements').$type<string[]>().notNull().default([]),
  coverImageUrl: text('cover_image_url'),
  requireManualApproval: boolean('require_manual_approval').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const athletePii = pgTable('athlete_pii', {
  id: serial('id').primaryKey(),
  athleteProfileId: integer('athlete_profile_id')
    .references(() => athleteProfiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fullAddress: text('full_address').notNull(),
  phoneNumber: text('phone_number').notNull(),
  emergencyContactName: text('emergency_contact_name').notNull(),
  emergencyContactPhone: text('emergency_contact_phone').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const athleteMedals = pgTable('athlete_medals', {
  id: serial('id').primaryKey(),
  athleteProfileId: integer('athlete_profile_id')
    .references(() => athleteProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  competition: text('competition').notNull(),
  tier: text('tier').notNull(), // 'Gold' | 'Silver' | 'Bronze' | 'Selection'
  year: integer('year').notNull(),
  certificateUrl: text('certificate_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const performanceTrials = pgTable('performance_trials', {
  id: serial('id').primaryKey(),
  athleteProfileId: integer('athlete_profile_id')
    .references(() => athleteProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  drillType: text('drill_type').notNull(),
  videoUrl: text('video_url'),
  thumbnailUrl: text('thumbnail_url'),
  recordedDate: text('recorded_date').notNull(),
  metricsJson: jsonb('metrics_json').$type<TrialAnalysisMetrics>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const scoutProfiles = pgTable('scout_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  organization: text('organization').notNull(),
  specializedSports: jsonb('specialized_sports').$type<string[]>().notNull(),
  licenseNumber: text('license_number').notNull(),
  academyId: text('academy_id').notNull(),
  credentialNotes: text('credential_notes').notNull(),
  verificationStatus: text('verification_status').notNull().default('pending'), // 'pending' | 'verified' | 'rejected'
  currentlyTrainingCount: integer('currently_training_count').notNull().default(0),
  totalTrainedCount: integer('total_trained_count').notNull().default(0),
  bio: text('bio').notNull(),
  region: text('region').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const scoutSessions = pgTable('scout_sessions', {
  id: serial('id').primaryKey(),
  scoutProfileId: integer('scout_profile_id')
    .references(() => scoutProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  sport: text('sport').notNull(),
  sessionDate: text('session_date').notNull(),
  location: text('location').notNull(),
  athletesEvaluated: integer('athletes_evaluated').notNull(),
  athletesSelected: integer('athletes_selected').notNull(),
  featuredStudentName: text('featured_student_name').notNull(),
  featuredPerformance: text('featured_performance').notNull(),
  summary: text('summary').notNull(),
  imageUrl: text('image_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactAccessRequests = pgTable('contact_access_requests', {
  id: serial('id').primaryKey(),
  athleteProfileId: integer('athlete_profile_id')
    .references(() => athleteProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  scoutProfileId: integer('scout_profile_id')
    .references(() => scoutProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const directMessages = pgTable('direct_messages', {
  id: serial('id').primaryKey(),
  athleteUserId: integer('athlete_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  scoutUserId: integer('scout_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  senderUserId: integer('sender_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one }) => ({
  athleteProfile: one(athleteProfiles, {
    fields: [users.id],
    references: [athleteProfiles.userId],
  }),
  scoutProfile: one(scoutProfiles, {
    fields: [users.id],
    references: [scoutProfiles.userId],
  }),
}));

export const athleteProfilesRelations = relations(athleteProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [athleteProfiles.userId],
    references: [users.id],
  }),
  pii: one(athletePii, {
    fields: [athleteProfiles.id],
    references: [athletePii.athleteProfileId],
  }),
  medals: many(athleteMedals),
  trials: many(performanceTrials),
  accessRequests: many(contactAccessRequests),
}));

export const scoutProfilesRelations = relations(scoutProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [scoutProfiles.userId],
    references: [users.id],
  }),
  sessions: many(scoutSessions),
  accessRequests: many(contactAccessRequests),
}));
