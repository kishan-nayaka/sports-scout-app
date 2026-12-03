import { and, desc, eq, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  athleteMedals,
  athletePii,
  athleteProfiles,
  contactAccessRequests,
  directMessages,
  performanceTrials,
  scoutProfiles,
  scoutSessions,
  type TrialAnalysisMetrics,
  users,
} from './schema.ts';
import {
  type AccessRequestStatus,
  evaluateAthletePiiAccess,
  filterAthletesForViewer,
  type UserRole,
  type VerificationStatus,
  type ViewerContext,
} from '../lib/accessControl.ts';

export interface HydratedUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl: string | null;
  isSeed: boolean;
  athleteProfile: typeof athleteProfiles.$inferSelect | null;
  scoutProfile: typeof scoutProfiles.$inferSelect | null;
}

export async function getOrCreateFirebaseUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    const defaultRole: UserRole =
      email.toLowerCase() === 'rcb450472@gmail.com' ? 'admin' : 'guardian';

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: displayName?.trim() || email.split('@')[0] || 'Drona Member',
        role: defaultRole,
        isSeed: false,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function getHydratedUserById(userId: number): Promise<HydratedUser | null> {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return null;

    const [athleteProfile] = await db
      .select()
      .from(athleteProfiles)
      .where(eq(athleteProfiles.userId, user.id))
      .limit(1);

    const [scoutProfile] = await db
      .select()
      .from(scoutProfiles)
      .where(eq(scoutProfiles.userId, user.id))
      .limit(1);

    return {
      id: user.id,
      uid: user.uid,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      avatarUrl: user.avatarUrl,
      isSeed: user.isSeed,
      athleteProfile: athleteProfile ?? null,
      scoutProfile: scoutProfile ?? null,
    };
  } catch (error) {
    console.error('Failed to hydrate user:', error);
    throw new Error('Failed to load user profile.', { cause: error });
  }
}

export async function getSeedUserByUid(uid: string): Promise<HydratedUser | null> {
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.uid, uid), eq(users.isSeed, true)))
      .limit(1);
    if (!user) return null;
    return getHydratedUserById(user.id);
  } catch (error) {
    console.error('Failed to load demo persona:', error);
    throw new Error('Failed to load preview persona.', { cause: error });
  }
}

export function toViewerContext(user: HydratedUser | null): ViewerContext {
  if (!user) {
    return { userId: null, role: 'guardian' };
  }
  return {
    userId: user.id,
    role: user.role,
    scoutVerificationStatus: (user.scoutProfile?.verificationStatus as VerificationStatus) ?? null,
    scoutSpecializedSports: user.scoutProfile?.specializedSports ?? [],
  };
}

export async function listPublicAthletesForViewer(viewer: HydratedUser | null) {
  try {
    const rows = await db
      .select({
        profile: athleteProfiles,
        user: {
          id: users.id,
          fullName: users.fullName,
          avatarUrl: users.avatarUrl,
        },
      })
      .from(athleteProfiles)
      .innerJoin(users, eq(athleteProfiles.userId, users.id))
      .orderBy(desc(athleteProfiles.updatedAt));

    const allMedals = await db.select().from(athleteMedals);
    const allTrials = await db
      .select()
      .from(performanceTrials)
      .orderBy(desc(performanceTrials.createdAt));

    const combined = rows.map(({ profile, user }) => {
      const medals = allMedals.filter((m) => m.athleteProfileId === profile.id);
      const trials = allTrials.filter((t) => t.athleteProfileId === profile.id);
      const latestTrial = trials[0] ?? null;

      return {
        id: profile.id,
        userId: user.id,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        sport: profile.sport,
        position: profile.position,
        age: profile.age,
        region: profile.region,
        heightCm: profile.heightCm,
        bio: profile.bio,
        achievements: profile.achievements,
        coverImageUrl: profile.coverImageUrl,
        requireManualApproval: profile.requireManualApproval,
        medalCount: medals.length,
        trialCount: trials.length,
        latestIndex: latestTrial?.metricsJson?.overallIndex ?? null,
        latestMetrics: latestTrial?.metricsJson ?? null,
      };
    });

    const viewerCtx = toViewerContext(viewer);
    const filtered = filterAthletesForViewer(combined, viewerCtx);

    return {
      athletes: filtered,
      totalPlatformAthletes: combined.length,
      scopedToSports: viewerCtx.role === 'scout' ? viewerCtx.scoutSpecializedSports ?? [] : null,
    };
  } catch (error) {
    console.error('Failed to list athletes:', error);
    throw new Error('Failed to load athlete roster.', { cause: error });
  }
}

export async function getAthleteDossier(athleteProfileId: number, viewer: HydratedUser | null) {
  try {
    const [row] = await db
      .select({
        profile: athleteProfiles,
        user: {
          id: users.id,
          fullName: users.fullName,
          avatarUrl: users.avatarUrl,
        },
      })
      .from(athleteProfiles)
      .innerJoin(users, eq(athleteProfiles.userId, users.id))
      .where(eq(athleteProfiles.id, athleteProfileId))
      .limit(1);

    if (!row) return null;

    const viewerCtx = toViewerContext(viewer);

    // Enforce same-sport discovery restriction for scouts on direct dossier lookup too
    if (
      viewerCtx.role === 'scout' &&
      !filterAthletesForViewer([row.profile], viewerCtx).length
    ) {
      return { forbiddenBySport: true as const, sport: row.profile.sport };
    }

    const medals = await db
      .select()
      .from(athleteMedals)
      .where(eq(athleteMedals.athleteProfileId, athleteProfileId))
      .orderBy(desc(athleteMedals.year));

    const trials = await db
      .select()
      .from(performanceTrials)
      .where(eq(performanceTrials.athleteProfileId, athleteProfileId))
      .orderBy(desc(performanceTrials.createdAt));

    let existingRequestStatus: AccessRequestStatus | null = null;
    if (viewer?.role === 'scout' && viewer.scoutProfile) {
      const [reqRow] = await db
        .select()
        .from(contactAccessRequests)
        .where(
          and(
            eq(contactAccessRequests.athleteProfileId, athleteProfileId),
            eq(contactAccessRequests.scoutProfileId, viewer.scoutProfile.id)
          )
        )
        .limit(1);
      existingRequestStatus = (reqRow?.status as AccessRequestStatus) ?? null;
    }

    const piiDecision = evaluateAthletePiiAccess(
      viewerCtx,
      {
        athleteUserId: row.user.id,
        sport: row.profile.sport,
        requireManualApproval: row.profile.requireManualApproval,
      },
      existingRequestStatus
    );

    // ONLY query and project athlete_pii when server-side policy grants access
    let pii: {
      fullAddress: string;
      phoneNumber: string;
      emergencyContactName: string;
      emergencyContactPhone: string;
    } | null = null;

    if (piiDecision.allowed) {
      const [piiRow] = await db
        .select()
        .from(athletePii)
        .where(eq(athletePii.athleteProfileId, athleteProfileId))
        .limit(1);

      if (piiRow) {
        pii = {
          fullAddress: piiRow.fullAddress,
          phoneNumber: piiRow.phoneNumber,
          emergencyContactName: piiRow.emergencyContactName,
          emergencyContactPhone: piiRow.emergencyContactPhone,
        };
      }
    }

    return {
      forbiddenBySport: false as const,
      id: row.profile.id,
      userId: row.user.id,
      fullName: row.user.fullName,
      avatarUrl: row.user.avatarUrl,
      sport: row.profile.sport,
      position: row.profile.position,
      age: row.profile.age,
      region: row.profile.region,
      heightCm: row.profile.heightCm,
      bio: row.profile.bio,
      achievements: row.profile.achievements,
      coverImageUrl: row.profile.coverImageUrl,
      requireManualApproval: row.profile.requireManualApproval,
      medals,
      trials,
      piiAccess: piiDecision,
      pii,
    };
  } catch (error) {
    console.error('Failed to load athlete dossier:', error);
    throw new Error('Failed to load athlete details.', { cause: error });
  }
}

export async function listScoutPortfolios(includeUnverified = false) {
  try {
    const query = db
      .select({
        scout: scoutProfiles,
        user: {
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          avatarUrl: users.avatarUrl,
        },
      })
      .from(scoutProfiles)
      .innerJoin(users, eq(scoutProfiles.userId, users.id));

    const rows = includeUnverified
      ? await query.orderBy(desc(scoutProfiles.updatedAt))
      : await query
          .where(eq(scoutProfiles.verificationStatus, 'verified'))
          .orderBy(desc(scoutProfiles.totalTrainedCount));

    const sessions = await db
      .select()
      .from(scoutSessions)
      .orderBy(desc(scoutSessions.sessionDate));

    return rows.map(({ scout, user }) => ({
      id: scout.id,
      userId: user.id,
      fullName: user.fullName,
      email: includeUnverified ? user.email : undefined,
      avatarUrl: user.avatarUrl,
      organization: scout.organization,
      specializedSports: scout.specializedSports,
      licenseNumber: scout.licenseNumber,
      academyId: scout.academyId,
      credentialNotes: scout.credentialNotes,
      verificationStatus: scout.verificationStatus as VerificationStatus,
      currentlyTrainingCount: scout.currentlyTrainingCount,
      totalTrainedCount: scout.totalTrainedCount,
      bio: scout.bio,
      region: scout.region,
      sessions: sessions.filter((s) => s.scoutProfileId === scout.id),
    }));
  } catch (error) {
    console.error('Failed to list scout portfolios:', error);
    throw new Error('Failed to load scout portfolios.', { cause: error });
  }
}

export async function upsertAthleteProfileAndPii(
  userId: number,
  input: {
    fullName: string;
    sport: string;
    position: string;
    age: number;
    region: string;
    heightCm: number | null;
    bio: string;
    achievements: string[];
    requireManualApproval: boolean;
    fullAddress: string;
    phoneNumber: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  }
) {
  try {
    await db
      .update(users)
      .set({ fullName: input.fullName, role: 'athlete' })
      .where(eq(users.id, userId));

    const [existing] = await db
      .select()
      .from(athleteProfiles)
      .where(eq(athleteProfiles.userId, userId))
      .limit(1);

    let profileId: number;
    if (existing) {
      const [updated] = await db
        .update(athleteProfiles)
        .set({
          sport: input.sport,
          position: input.position,
          age: input.age,
          region: input.region,
          heightCm: input.heightCm,
          bio: input.bio,
          achievements: input.achievements,
          requireManualApproval: input.requireManualApproval,
          updatedAt: new Date(),
        })
        .where(eq(athleteProfiles.id, existing.id))
        .returning();
      profileId = updated.id;
    } else {
      const defaultCover =
        input.sport === 'Cricket'
          ? '/src/assets/images/drona_athlete_cricket_1795425397619.jpg'
          : input.sport === 'Badminton'
          ? '/src/assets/images/drona_athlete_badminton_1795425393477.jpg'
          : '/src/assets/images/drona_athlete_sprinter_1795425395634.jpg';

      const [created] = await db
        .insert(athleteProfiles)
        .values({
          userId,
          sport: input.sport,
          position: input.position,
          age: input.age,
          region: input.region,
          heightCm: input.heightCm,
          bio: input.bio,
          achievements: input.achievements,
          coverImageUrl: defaultCover,
          requireManualApproval: input.requireManualApproval,
        })
        .returning();
      profileId = created.id;
    }

    await db
      .insert(athletePii)
      .values({
        athleteProfileId: profileId,
        fullAddress: input.fullAddress,
        phoneNumber: input.phoneNumber,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
      })
      .onConflictDoUpdate({
        target: athletePii.athleteProfileId,
        set: {
          fullAddress: input.fullAddress,
          phoneNumber: input.phoneNumber,
          emergencyContactName: input.emergencyContactName,
          emergencyContactPhone: input.emergencyContactPhone,
          updatedAt: new Date(),
        },
      });

    return profileId;
  } catch (error) {
    console.error('Failed to save athlete profile:', error);
    throw new Error('Failed to save athlete profile.', { cause: error });
  }
}

export async function addAthleteMedalRecord(
  athleteProfileId: number,
  input: {
    title: string;
    competition: string;
    tier: string;
    year: number;
    certificateUrl?: string | null;
  }
) {
  try {
    const [medal] = await db
      .insert(athleteMedals)
      .values({
        athleteProfileId,
        title: input.title,
        competition: input.competition,
        tier: input.tier,
        year: input.year,
        certificateUrl: input.certificateUrl || null,
      })
      .returning();
    return medal;
  } catch (error) {
    console.error('Failed to insert medal:', error);
    throw new Error('Failed to save medal record.', { cause: error });
  }
}

export async function addPerformanceTrialRecord(
  athleteProfileId: number,
  input: {
    title: string;
    drillType: string;
    thumbnailUrl?: string | null;
    recordedDate: string;
    metricsJson: TrialAnalysisMetrics;
  }
) {
  try {
    const [trial] = await db
      .insert(performanceTrials)
      .values({
        athleteProfileId,
        title: input.title,
        drillType: input.drillType,
        thumbnailUrl: input.thumbnailUrl || null,
        recordedDate: input.recordedDate,
        metricsJson: input.metricsJson,
      })
      .returning();
    return trial;
  } catch (error) {
    console.error('Failed to save performance trial:', error);
    throw new Error('Failed to save trial analysis.', { cause: error });
  }
}

export async function upsertScoutProfileRecord(
  userId: number,
  input: {
    fullName: string;
    organization: string;
    specializedSports: string[];
    licenseNumber: string;
    academyId: string;
    credentialNotes: string;
    currentlyTrainingCount: number;
    totalTrainedCount: number;
    bio: string;
    region: string;
  }
) {
  try {
    await db
      .update(users)
      .set({ fullName: input.fullName, role: 'scout' })
      .where(eq(users.id, userId));

    const [existing] = await db
      .select()
      .from(scoutProfiles)
      .where(eq(scoutProfiles.userId, userId))
      .limit(1);

    if (existing) {
      // If credentials change on a non-verified profile, re-queue as pending; preserve verified status if only bio/counters changed
      const credentialsChanged =
        existing.licenseNumber !== input.licenseNumber ||
        existing.academyId !== input.academyId;
      const nextStatus =
        existing.verificationStatus === 'verified' && !credentialsChanged
          ? 'verified'
          : 'pending';

      const [updated] = await db
        .update(scoutProfiles)
        .set({
          organization: input.organization,
          specializedSports: input.specializedSports,
          licenseNumber: input.licenseNumber,
          academyId: input.academyId,
          credentialNotes: input.credentialNotes,
          currentlyTrainingCount: input.currentlyTrainingCount,
          totalTrainedCount: input.totalTrainedCount,
          bio: input.bio,
          region: input.region,
          verificationStatus: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(scoutProfiles.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(scoutProfiles)
      .values({
        userId,
        organization: input.organization,
        specializedSports: input.specializedSports,
        licenseNumber: input.licenseNumber,
        academyId: input.academyId,
        credentialNotes: input.credentialNotes,
        verificationStatus: 'pending',
        currentlyTrainingCount: input.currentlyTrainingCount,
        totalTrainedCount: input.totalTrainedCount,
        bio: input.bio,
        region: input.region,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to save scout profile:', error);
    throw new Error('Failed to save scout credentials.', { cause: error });
  }
}

export async function addScoutSessionRecord(
  scoutProfileId: number,
  input: {
    title: string;
    sport: string;
    sessionDate: string;
    location: string;
    athletesEvaluated: number;
    athletesSelected: number;
    featuredStudentName: string;
    featuredPerformance: string;
    summary: string;
    imageUrl?: string | null;
  }
) {
  try {
    const [session] = await db
      .insert(scoutSessions)
      .values({
        scoutProfileId,
        title: input.title,
        sport: input.sport,
        sessionDate: input.sessionDate,
        location: input.location,
        athletesEvaluated: input.athletesEvaluated,
        athletesSelected: input.athletesSelected,
        featuredStudentName: input.featuredStudentName,
        featuredPerformance: input.featuredPerformance,
        summary: input.summary,
        imageUrl:
          input.imageUrl || '/src/assets/images/drona_scout_india_camp_1795425409656.jpg',
      })
      .returning();
    return session;
  } catch (error) {
    console.error('Failed to create scout session:', error);
    throw new Error('Failed to add showcase session.', { cause: error });
  }
}

export async function updateScoutVerificationStatus(
  scoutProfileId: number,
  status: VerificationStatus
) {
  try {
    const [updated] = await db
      .update(scoutProfiles)
      .set({ verificationStatus: status, updatedAt: new Date() })
      .where(eq(scoutProfiles.id, scoutProfileId))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update scout verification:', error);
    throw new Error('Failed to update verification status.', { cause: error });
  }
}

export async function createOrGetContactAccessRequest(
  athleteProfileId: number,
  scoutProfileId: number,
  message: string
) {
  try {
    const [existing] = await db
      .select()
      .from(contactAccessRequests)
      .where(
        and(
          eq(contactAccessRequests.athleteProfileId, athleteProfileId),
          eq(contactAccessRequests.scoutProfileId, scoutProfileId)
        )
      )
      .limit(1);

    if (existing) {
      return existing;
    }

    const [created] = await db
      .insert(contactAccessRequests)
      .values({
        athleteProfileId,
        scoutProfileId,
        status: 'pending',
        message,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create access request:', error);
    throw new Error('Failed to submit contact access request.', { cause: error });
  }
}

export async function listAccessRequestsForAthlete(athleteProfileId: number) {
  try {
    const rows = await db
      .select({
        request: contactAccessRequests,
        scout: scoutProfiles,
        scoutUser: {
          id: users.id,
          fullName: users.fullName,
          avatarUrl: users.avatarUrl,
        },
      })
      .from(contactAccessRequests)
      .innerJoin(scoutProfiles, eq(contactAccessRequests.scoutProfileId, scoutProfiles.id))
      .innerJoin(users, eq(scoutProfiles.userId, users.id))
      .where(eq(contactAccessRequests.athleteProfileId, athleteProfileId))
      .orderBy(desc(contactAccessRequests.createdAt));

    return rows.map(({ request, scout, scoutUser }) => ({
      id: request.id,
      status: request.status as AccessRequestStatus,
      message: request.message,
      createdAt: request.createdAt,
      scoutProfileId: scout.id,
      scoutUserId: scoutUser.id,
      scoutName: scoutUser.fullName,
      organization: scout.organization,
      licenseNumber: scout.licenseNumber,
      specializedSports: scout.specializedSports,
      currentlyTrainingCount: scout.currentlyTrainingCount,
      totalTrainedCount: scout.totalTrainedCount,
    }));
  } catch (error) {
    console.error('Failed to list access requests:', error);
    throw new Error('Failed to load contact access requests.', { cause: error });
  }
}

export async function resolveContactAccessRequest(
  requestId: number,
  athleteProfileId: number,
  status: 'approved' | 'rejected'
) {
  try {
    const [updated] = await db
      .update(contactAccessRequests)
      .set({ status, updatedAt: new Date() })
      .where(
        and(
          eq(contactAccessRequests.id, requestId),
          eq(contactAccessRequests.athleteProfileId, athleteProfileId)
        )
      )
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update access request:', error);
    throw new Error('Failed to update access request.', { cause: error });
  }
}

export async function listDirectMessagesForUser(user: HydratedUser) {
  try {
    const rows = await db
      .select()
      .from(directMessages)
      .where(
        or(
          eq(directMessages.athleteUserId, user.id),
          eq(directMessages.scoutUserId, user.id)
        )
      )
      .orderBy(directMessages.createdAt);

    const allUsers = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        role: users.role,
        avatarUrl: users.avatarUrl,
      })
      .from(users);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    return rows.map((m) => ({
      id: m.id,
      athleteUserId: m.athleteUserId,
      scoutUserId: m.scoutUserId,
      senderUserId: m.senderUserId,
      body: m.body,
      createdAt: m.createdAt,
      athleteName: userMap.get(m.athleteUserId)?.fullName ?? 'Athlete',
      scoutName: userMap.get(m.scoutUserId)?.fullName ?? 'Scout',
      senderName: userMap.get(m.senderUserId)?.fullName ?? 'Member',
    }));
  } catch (error) {
    console.error('Failed to load direct messages:', error);
    throw new Error('Failed to load messages.', { cause: error });
  }
}

export async function sendDirectMessageRecord(input: {
  athleteUserId: number;
  scoutUserId: number;
  senderUserId: number;
  body: string;
}) {
  try {
    const [msg] = await db.insert(directMessages).values(input).returning();
    return msg;
  } catch (error) {
    console.error('Failed to send direct message:', error);
    throw new Error('Failed to send message.', { cause: error });
  }
}
