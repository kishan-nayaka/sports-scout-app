import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq, and } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  athleteProfiles,
  contactAccessRequests,
  scoutProfiles,
  users,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  addAthleteMedalRecord,
  addPerformanceTrialRecord,
  addScoutSessionRecord,
  createOrGetContactAccessRequest,
  getAthleteDossier,
  getHydratedUserById,
  getSeedUserByUid,
  listAccessRequestsForAthlete,
  listDirectMessagesForUser,
  listPublicAthletesForViewer,
  listScoutPortfolios,
  resolveContactAccessRequest,
  sendDirectMessageRecord,
  toViewerContext,
  updateScoutVerificationStatus,
  upsertAthleteProfileAndPii,
  upsertScoutProfileRecord,
} from './src/db/repository.ts';
import {
  ALLOWED_DEMO_UIDS,
  type AuthRequest,
  createSignedDemoToken,
  type DemoPersonaUid,
  optionalAuth,
  requireAuth,
} from './src/middleware/auth.ts';
import {
  type AccessRequestStatus,
  evaluateAthletePiiAccess,
  isSafeMediaUrl,
  scoutCoversSport,
  SUPPORTED_SPORTS,
  type UserRole,
} from './src/lib/accessControl.ts';
import { analyzeTrialPerformanceWithGemini } from './src/lib/geminiAnalyzer.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Lazy database seed middleware on API traffic (avoids eager startup probes)
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureSeedData();
      next();
    } catch (error) {
      console.error('Seed initialization failed:', error);
      res.status(503).json({
        error: 'Database is initializing. Please retry in a moment.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Auth & Identity Routes
  // ---------------------------------------------------------------------------

  app.post('/api/auth/demo-session', async (req, res) => {
    try {
      const uid = String(req.body?.uid ?? '');
      if (!(ALLOWED_DEMO_UIDS as readonly string[]).includes(uid)) {
        return res.status(400).json({ error: 'Invalid preview persona selected.' });
      }
      const user = await getSeedUserByUid(uid);
      if (!user) {
        return res.status(404).json({ error: 'Preview persona not found.' });
      }
      const token = createSignedDemoToken(uid as DemoPersonaUid);
      return res.json({ token, user });
    } catch (error: any) {
      console.error('Demo session failed:', error);
      return res.status(500).json({ error: error.message || 'Unable to start session.' });
    }
  });

  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      let ownDossier = null;
      if (user.role === 'athlete' && user.athleteProfile) {
        ownDossier = await getAthleteDossier(user.athleteProfile.id, user);
      }
      return res.json({
        user,
        authMode: req.authMode,
        ownDossier,
      });
    } catch (error: any) {
      console.error('GET /api/me error:', error);
      return res.status(500).json({ error: error.message || 'Failed to load session.' });
    }
  });

  app.post('/api/me/role', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.isSeed) {
        return res.status(403).json({
          error: 'Preview personas have fixed roles. Switch persona or sign in with Google.',
        });
      }
      const requestedRole = String(req.body?.role ?? '') as UserRole;
      const validRoles: UserRole[] = ['athlete', 'scout', 'guardian', 'admin'];
      if (!validRoles.includes(requestedRole)) {
        return res.status(400).json({ error: 'Invalid role selected.' });
      }
      if (
        requestedRole === 'admin' &&
        user.email.toLowerCase() !== 'rcb450472@gmail.com'
      ) {
        return res.status(403).json({ error: 'Admin role is restricted to platform administrators.' });
      }

      const fullName =
        typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2
          ? req.body.fullName.trim().slice(0, 100)
          : user.fullName;

      await db
        .update(users)
        .set({ role: requestedRole, fullName })
        .where(eq(users.id, user.id));

      const hydrated = await getHydratedUserById(user.id);
      return res.json({ user: hydrated });
    } catch (error: any) {
      console.error('POST /api/me/role error:', error);
      return res.status(500).json({ error: error.message || 'Failed to update role.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Athletes Discovery & Dossier Routes (Strict PII & Same-Sport Enforcement)
  // ---------------------------------------------------------------------------

  app.get('/api/athletes', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const result = await listPublicAthletesForViewer(req.currentUser ?? null);
      return res.json(result);
    } catch (error: any) {
      console.error('GET /api/athletes error:', error);
      return res.status(500).json({ error: error.message || 'Failed to load athletes.' });
    }
  });

  app.get('/api/athletes/:id', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid athlete ID.' });
      }
      const dossier = await getAthleteDossier(id, req.currentUser ?? null);
      if (!dossier) {
        return res.status(404).json({ error: 'Athlete profile not found.' });
      }
      if (dossier.forbiddenBySport) {
        return res.status(403).json({
          error: `Same-sport policy: Your scout credentials are not registered for ${dossier.sport}.`,
        });
      }
      return res.json(dossier);
    } catch (error: any) {
      console.error('GET /api/athletes/:id error:', error);
      return res.status(500).json({ error: error.message || 'Failed to load athlete dossier.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Athlete Studio Routes (Profile, PII Vault, Medals, AI Trial Analysis, Access Approvals)
  // ---------------------------------------------------------------------------

  app.put('/api/athlete/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'athlete') {
        return res.status(403).json({ error: 'Only Athlete accounts can edit an athlete profile.' });
      }

      const body = req.body ?? {};
      const fullName = String(body.fullName ?? user.fullName).trim();
      const sport = String(body.sport ?? '').trim();
      const position = String(body.position ?? '').trim();
      const age = Number(body.age);
      const region = String(body.region ?? '').trim();
      const heightCm = body.heightCm ? Number(body.heightCm) : null;
      const bio = String(body.bio ?? '').trim();
      const fullAddress = String(body.fullAddress ?? '').trim();
      const phoneNumber = String(body.phoneNumber ?? '').trim();
      const emergencyContactName = String(body.emergencyContactName ?? '').trim();
      const emergencyContactPhone = String(body.emergencyContactPhone ?? '').trim();
      const requireManualApproval = Boolean(body.requireManualApproval);

      if (!fullName || !sport || !position || !region || !bio) {
        return res.status(400).json({ error: 'All public profile fields are required.' });
      }
      if (!(SUPPORTED_SPORTS as readonly string[]).includes(sport)) {
        return res.status(400).json({ error: 'Please choose a supported sport category.' });
      }
      if (!Number.isInteger(age) || age < 12 || age > 35) {
        return res.status(400).json({ error: 'Athlete age must be between 12 and 35.' });
      }
      if (!fullAddress || !phoneNumber || !emergencyContactName || !emergencyContactPhone) {
        return res.status(400).json({
          error: 'Full address, phone number, and emergency contact details are required in the PII vault.',
        });
      }

      const achievements: string[] = Array.isArray(body.achievements)
        ? body.achievements
            .map((a: unknown) => String(a).trim())
            .filter(Boolean)
            .slice(0, 12)
        : [];

      const profileId = await upsertAthleteProfileAndPii(user.id, {
        fullName,
        sport,
        position,
        age,
        region,
        heightCm: heightCm && Number.isFinite(heightCm) ? Math.round(heightCm) : null,
        bio,
        achievements,
        requireManualApproval,
        fullAddress,
        phoneNumber,
        emergencyContactName,
        emergencyContactPhone,
      });

      const hydrated = await getHydratedUserById(user.id);
      const ownDossier = await getAthleteDossier(profileId, hydrated);
      return res.json({ user: hydrated, ownDossier });
    } catch (error: any) {
      console.error('PUT /api/athlete/profile error:', error);
      return res.status(500).json({ error: error.message || 'Failed to update athlete profile.' });
    }
  });

  app.post('/api/athlete/medals', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'athlete' || !user.athleteProfile) {
        return res.status(403).json({
          error: 'Create your Athlete profile before adding medals or certificates.',
        });
      }

      const title = String(req.body?.title ?? '').trim();
      const competition = String(req.body?.competition ?? '').trim();
      const tier = String(req.body?.tier ?? 'Gold').trim();
      const year = Number(req.body?.year);
      const certificateUrl = req.body?.certificateUrl ? String(req.body.certificateUrl).trim() : null;

      if (!title || !competition) {
        return res.status(400).json({ error: 'Medal title and competition name are required.' });
      }
      if (!['Gold', 'Silver', 'Bronze', 'Selection'].includes(tier)) {
        return res.status(400).json({ error: 'Invalid medal tier.' });
      }
      if (!Number.isInteger(year) || year < 2010 || year > 2030) {
        return res.status(400).json({ error: 'Please provide a valid competition year.' });
      }
      if (!isSafeMediaUrl(certificateUrl)) {
        return res.status(400).json({
          error: 'Certificate image must be a valid PNG, JPEG, or WebP upload or HTTPS URL.',
        });
      }

      const medal = await addAthleteMedalRecord(user.athleteProfile.id, {
        title,
        competition,
        tier,
        year,
        certificateUrl,
      });
      return res.status(201).json({ medal });
    } catch (error: any) {
      console.error('POST /api/athlete/medals error:', error);
      return res.status(500).json({ error: error.message || 'Failed to add medal.' });
    }
  });

  app.post('/api/athlete/trials/analyze', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'athlete' || !user.athleteProfile) {
        return res.status(403).json({
          error: 'Only Athletes with an active profile can submit trial videos for analysis.',
        });
      }

      const title = String(req.body?.title ?? '').trim();
      const drillType = String(req.body?.drillType ?? '').trim();
      const notes = String(req.body?.notes ?? '').trim();
      const frameDataUrl =
        typeof req.body?.frameDataUrl === 'string' ? req.body.frameDataUrl.trim() : '';

      if (!title || !drillType) {
        return res.status(400).json({ error: 'Trial title and drill category are required.' });
      }

      let frameBase64: string | undefined;
      let frameMimeType: string | undefined;
      let thumbnailUrl: string | null = user.athleteProfile.coverImageUrl ?? null;

      if (frameDataUrl) {
        const match = frameDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return res.status(400).json({
            error: 'Uploaded trial frame must be a valid PNG, JPEG, or WebP image.',
          });
        }
        frameMimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
        frameBase64 = match[2];
        // Store compact thumbnail data URL if under 400KB
        if (frameDataUrl.length < 400_000) {
          thumbnailUrl = frameDataUrl;
        }
      }

      const metrics = await analyzeTrialPerformanceWithGemini({
        sport: user.athleteProfile.sport,
        position: user.athleteProfile.position,
        athleteAge: user.athleteProfile.age,
        drillType,
        title,
        notes,
        frameBase64,
        frameMimeType,
      });

      const recordedDate = new Date().toISOString().slice(0, 10);
      const trial = await addPerformanceTrialRecord(user.athleteProfile.id, {
        title,
        drillType,
        thumbnailUrl,
        recordedDate,
        metricsJson: metrics,
      });

      return res.status(201).json({ trial });
    } catch (error: any) {
      console.error('POST /api/athlete/trials/analyze error:', error);
      return res.status(502).json({
        error:
          error.message ||
          'AI trial analysis could not complete right now. Verify GEMINI_API_KEY in Settings > Secrets.',
      });
    }
  });

  app.get('/api/athlete/access-requests', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'athlete' || !user.athleteProfile) {
        return res.status(403).json({ error: 'Only Athletes can view incoming contact requests.' });
      }
      const requests = await listAccessRequestsForAthlete(user.athleteProfile.id);
      return res.json({ requests });
    } catch (error: any) {
      console.error('GET /api/athlete/access-requests error:', error);
      return res.status(500).json({ error: error.message || 'Failed to load access requests.' });
    }
  });

  app.patch('/api/athlete/access-requests/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'athlete' || !user.athleteProfile) {
        return res.status(403).json({ error: 'Only Athletes can approve or decline access requests.' });
      }
      const requestId = Number(req.params.id);
      const status = String(req.body?.status ?? '');
      if (!Number.isInteger(requestId) || (status !== 'approved' && status !== 'rejected')) {
        return res.status(400).json({ error: 'Invalid access request decision.' });
      }
      const updated = await resolveContactAccessRequest(
        requestId,
        user.athleteProfile.id,
        status
      );
      if (!updated) {
        return res.status(404).json({ error: 'Access request not found.' });
      }
      return res.json({ request: updated });
    } catch (error: any) {
      console.error('PATCH /api/athlete/access-requests/:id error:', error);
      return res.status(500).json({ error: error.message || 'Failed to update access request.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Scout Portfolios, Verification Credentials, Sessions & Access Requests
  // ---------------------------------------------------------------------------

  app.get('/api/scouts', optionalAuth, async (_req, res) => {
    try {
      const scouts = await listScoutPortfolios(false);
      return res.json({ scouts });
    } catch (error: any) {
      console.error('GET /api/scouts error:', error);
      return res.status(500).json({ error: error.message || 'Failed to load scout portfolios.' });
    }
  });

  app.put('/api/scout/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'scout') {
        return res.status(403).json({ error: 'Only Scout / Coach accounts can update scout credentials.' });
      }

      const body = req.body ?? {};
      const fullName = String(body.fullName ?? user.fullName).trim();
      const organization = String(body.organization ?? '').trim();
      const licenseNumber = String(body.licenseNumber ?? '').trim();
      const academyId = String(body.academyId ?? '').trim();
      const credentialNotes = String(body.credentialNotes ?? '').trim();
      const bio = String(body.bio ?? '').trim();
      const region = String(body.region ?? '').trim();
      const currentlyTrainingCount = Math.max(0, Number(body.currentlyTrainingCount ?? 0));
      const totalTrainedCount = Math.max(
        currentlyTrainingCount,
        Number(body.totalTrainedCount ?? 0)
      );

      const specializedSports: string[] = Array.isArray(body.specializedSports)
        ? body.specializedSports
            .map((s: unknown) => String(s).trim())
            .filter((s: string) => (SUPPORTED_SPORTS as readonly string[]).includes(s))
        : [];

      if (!fullName || !organization || !licenseNumber || !academyId || !region || !bio) {
        return res.status(400).json({
          error: 'Organization, coaching license, academy ID, region, and bio are required.',
        });
      }
      if (specializedSports.length === 0) {
        return res.status(400).json({ error: 'Select at least one sport of specialization.' });
      }

      await upsertScoutProfileRecord(user.id, {
        fullName,
        organization,
        specializedSports,
        licenseNumber,
        academyId,
        credentialNotes,
        currentlyTrainingCount: Math.round(currentlyTrainingCount),
        totalTrainedCount: Math.round(totalTrainedCount),
        bio,
        region,
      });

      const hydrated = await getHydratedUserById(user.id);
      return res.json({ user: hydrated });
    } catch (error: any) {
      console.error('PUT /api/scout/profile error:', error);
      return res.status(500).json({ error: error.message || 'Failed to save scout profile.' });
    }
  });

  app.post('/api/scout/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'scout' || !user.scoutProfile) {
        return res.status(403).json({ error: 'Create your Scout profile before publishing a campaign.' });
      }

      const body = req.body ?? {};
      const title = String(body.title ?? '').trim();
      const sport = String(body.sport ?? '').trim();
      const sessionDate = String(body.sessionDate ?? '').trim();
      const location = String(body.location ?? '').trim();
      const athletesEvaluated = Number(body.athletesEvaluated);
      const athletesSelected = Number(body.athletesSelected);
      const featuredStudentName = String(body.featuredStudentName ?? '').trim();
      const featuredPerformance = String(body.featuredPerformance ?? '').trim();
      const summary = String(body.summary ?? '').trim();
      const imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;

      if (!title || !sport || !sessionDate || !location || !featuredStudentName || !featuredPerformance || !summary) {
        return res.status(400).json({ error: 'All selection campaign fields are required.' });
      }
      if (!scoutCoversSport(user.scoutProfile.specializedSports, sport)) {
        return res.status(403).json({
          error: 'Selection sessions must belong to one of your registered sports of specialization.',
        });
      }
      if (!Number.isFinite(athletesEvaluated) || athletesEvaluated < 1 || !Number.isFinite(athletesSelected) || athletesSelected < 0) {
        return res.status(400).json({ error: 'Provide valid athlete evaluated and selected counts.' });
      }
      if (!isSafeMediaUrl(imageUrl)) {
        return res.status(400).json({ error: 'Invalid campaign image URL.' });
      }

      const session = await addScoutSessionRecord(user.scoutProfile.id, {
        title,
        sport,
        sessionDate,
        location,
        athletesEvaluated: Math.round(athletesEvaluated),
        athletesSelected: Math.round(athletesSelected),
        featuredStudentName,
        featuredPerformance,
        summary,
        imageUrl,
      });

      return res.status(201).json({ session });
    } catch (error: any) {
      console.error('POST /api/scout/sessions error:', error);
      return res.status(500).json({ error: error.message || 'Failed to publish selection session.' });
    }
  });

  app.post('/api/athletes/:id/request-access', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'scout' || !user.scoutProfile) {
        return res.status(403).json({ error: 'Only Verified Scouts can request athlete contact access.' });
      }
      if (user.scoutProfile.verificationStatus !== 'verified') {
        return res.status(403).json({
          error: 'Your scout credentials must be verified by an Admin before requesting athlete contact info.',
        });
      }

      const athleteProfileId = Number(req.params.id);
      if (!Number.isInteger(athleteProfileId) || athleteProfileId <= 0) {
        return res.status(400).json({ error: 'Invalid athlete ID.' });
      }

      const [athlete] = await db
        .select()
        .from(athleteProfiles)
        .where(eq(athleteProfiles.id, athleteProfileId))
        .limit(1);

      if (!athlete) {
        return res.status(404).json({ error: 'Athlete not found.' });
      }

      if (!scoutCoversSport(user.scoutProfile.specializedSports, athlete.sport)) {
        return res.status(403).json({
          error: `Same-sport enforcement: You can only contact athletes in ${user.scoutProfile.specializedSports.join(', ')}.`,
        });
      }

      const message =
        String(req.body?.message ?? '').trim() ||
        `Verified ${athlete.sport} scout requesting contact access for upcoming evaluation trials.`;

      const requestRow = await createOrGetContactAccessRequest(
        athleteProfileId,
        user.scoutProfile.id,
        message.slice(0, 400)
      );

      return res.status(201).json({ request: requestRow });
    } catch (error: any) {
      console.error('POST /api/athletes/:id/request-access error:', error);
      return res.status(500).json({ error: error.message || 'Failed to request contact access.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Direct Messaging Routes (Verified Same-Sport Scouts <-> Athletes Only)
  // ---------------------------------------------------------------------------

  app.get('/api/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role === 'guardian') {
        return res.status(403).json({
          error: 'Guardian accounts have read-only public access and cannot access direct messages.',
        });
      }
      const messages = await listDirectMessagesForUser(user);
      return res.json({ messages });
    } catch (error: any) {
      console.error('GET /api/messages error:', error);
      return res.status(500).json({ error: error.message || 'Failed to load messages.' });
    }
  });

  app.post('/api/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.currentUser!;
      if (user.role !== 'scout' && user.role !== 'athlete') {
        return res.status(403).json({
          error: 'Direct messaging is restricted to verified Scouts and Athletes.',
        });
      }

      const bodyText = String(req.body?.body ?? '').trim();
      if (!bodyText || bodyText.length > 1500) {
        return res.status(400).json({ error: 'Message text must be between 1 and 1500 characters.' });
      }

      let athleteUserId: number;
      let scoutUserId: number;

      if (user.role === 'scout') {
        if (!user.scoutProfile || user.scoutProfile.verificationStatus !== 'verified') {
          return res.status(403).json({
            error: 'Only verified Authorized Scouts can initiate Direct Messages.',
          });
        }
        athleteUserId = Number(req.body?.athleteUserId);
        scoutUserId = user.id;

        const [athleteProfile] = await db
          .select()
          .from(athleteProfiles)
          .where(eq(athleteProfiles.userId, athleteUserId))
          .limit(1);

        if (!athleteProfile) {
          return res.status(404).json({ error: 'Target athlete not found.' });
        }

        const [reqRow] = await db
          .select()
          .from(contactAccessRequests)
          .where(
            and(
              eq(contactAccessRequests.athleteProfileId, athleteProfile.id),
              eq(contactAccessRequests.scoutProfileId, user.scoutProfile.id)
            )
          )
          .limit(1);

        const decision = evaluateAthletePiiAccess(
          toViewerContext(user),
          {
            athleteUserId,
            sport: athleteProfile.sport,
            requireManualApproval: athleteProfile.requireManualApproval,
          },
          (reqRow?.status as AccessRequestStatus) ?? null
        );

        if (!decision.canDirectMessage) {
          return res.status(403).json({
            error:
              decision.reason === 'sport_mismatch'
                ? 'Same-sport policy prohibits messaging athletes outside your registered sport.'
                : 'Athlete approval is required before initiating Direct Messages.',
          });
        }
      } else {
        // Athlete replying to a verified same-sport scout
        athleteUserId = user.id;
        scoutUserId = Number(req.body?.scoutUserId);
        const [scout] = await db
          .select()
          .from(scoutProfiles)
          .where(eq(scoutProfiles.userId, scoutUserId))
          .limit(1);

        if (!scout || scout.verificationStatus !== 'verified') {
          return res.status(403).json({ error: 'You can only exchange direct messages with verified scouts.' });
        }
      }

      const message = await sendDirectMessageRecord({
        athleteUserId,
        scoutUserId,
        senderUserId: user.id,
        body: bodyText,
      });

      return res.status(201).json({ message });
    } catch (error: any) {
      console.error('POST /api/messages error:', error);
      return res.status(500).json({ error: error.message || 'Failed to send message.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Admin Verification Queue Routes
  // ---------------------------------------------------------------------------

  app.get('/api/admin/scouts', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.currentUser?.role !== 'admin') {
        return res.status(403).json({ error: 'Admin privileges required.' });
      }
      const scouts = await listScoutPortfolios(true);
      return res.json({ scouts });
    } catch (error: any) {
      console.error('GET /api/admin/scouts error:', error);
      return res.status(500).json({ error: error.message || 'Failed to load verification queue.' });
    }
  });

  app.patch('/api/admin/scouts/:id/verify', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.currentUser?.role !== 'admin') {
        return res.status(403).json({ error: 'Admin privileges required.' });
      }
      const scoutProfileId = Number(req.params.id);
      const status = String(req.body?.status ?? '');
      if (
        !Number.isInteger(scoutProfileId) ||
        !['verified', 'rejected', 'pending'].includes(status)
      ) {
        return res.status(400).json({ error: 'Invalid verification decision.' });
      }
      const updated = await updateScoutVerificationStatus(
        scoutProfileId,
        status as 'verified' | 'rejected' | 'pending'
      );
      if (!updated) {
        return res.status(404).json({ error: 'Scout application not found.' });
      }
      return res.json({ scout: updated });
    } catch (error: any) {
      console.error('PATCH /api/admin/scouts/:id/verify error:', error);
      return res.status(500).json({ error: error.message || 'Failed to update scout status.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Vite Middleware (Dev) & Static Assets (Prod)
  // ---------------------------------------------------------------------------

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Drona server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
