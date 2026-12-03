import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  athleteMedals,
  athletePii,
  athleteProfiles,
  directMessages,
  performanceTrials,
  scoutProfiles,
  scoutSessions,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;
let seededFlag = false;

export async function ensureSeedData(): Promise<void> {
  if (seededFlag) return;
  if (seedPromise) return seedPromise;

  seedPromise = runSeedInternal()
    .then(() => {
      seededFlag = true;
    })
    .catch((err) => {
      seedPromise = null;
      throw err;
    });

  return seedPromise;
}

async function runSeedInternal(): Promise<void> {
  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, 'seed-athlete-ananya'))
      .limit(1);

    if (existing.length > 0) {
      return;
    }

    // 1. Seed Indian Users
    const [ananyaUser] = await db
      .insert(users)
      .values({
        uid: 'seed-athlete-ananya',
        email: 'ananya.deshmukh@drona.in',
        fullName: 'Ananya Deshmukh',
        role: 'athlete',
        avatarUrl: '/src/assets/images/drona_athlete_sprinter_1795425395634.jpg',
        isSeed: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { fullName: 'Ananya Deshmukh' },
      })
      .returning();

    const [arjunUser] = await db
      .insert(users)
      .values({
        uid: 'seed-athlete-arjun',
        email: 'arjun.choudhary@drona.in',
        fullName: 'Arjun Choudhary',
        role: 'athlete',
        avatarUrl: '/src/assets/images/drona_hero_india_track_1795425395919.jpg',
        isSeed: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { fullName: 'Arjun Choudhary' },
      })
      .returning();

    const [rohanUser] = await db
      .insert(users)
      .values({
        uid: 'seed-athlete-rohan',
        email: 'rohan.kulkarni@drona.in',
        fullName: 'Rohan Kulkarni',
        role: 'athlete',
        avatarUrl: '/src/assets/images/drona_athlete_cricket_1795425397619.jpg',
        isSeed: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { fullName: 'Rohan Kulkarni' },
      })
      .returning();

    const [kavyaUser] = await db
      .insert(users)
      .values({
        uid: 'seed-athlete-kavya',
        email: 'kavya.nair@drona.in',
        fullName: 'Kavya Nair',
        role: 'athlete',
        avatarUrl: '/src/assets/images/drona_athlete_badminton_1795425393477.jpg',
        isSeed: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { fullName: 'Kavya Nair' },
      })
      .returning();

    const [vikramUser] = await db
      .insert(users)
      .values({
        uid: 'seed-scout-vikram',
        email: 'vikram.rathore@drona.in',
        fullName: 'Coach Vikram Rathore',
        role: 'scout',
        avatarUrl: '/src/assets/images/drona_scout_india_camp_1795425409656.jpg',
        isSeed: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { fullName: 'Coach Vikram Rathore' },
      })
      .returning();

    const [meeraUser] = await db
      .insert(users)
      .values({
        uid: 'seed-scout-meera',
        email: 'meera.menon@drona.in',
        fullName: 'Coach Meera Menon',
        role: 'scout',
        avatarUrl: '/src/assets/images/drona_athlete_badminton_1795425393477.jpg',
        isSeed: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { fullName: 'Coach Meera Menon' },
      })
      .returning();

    const [harpreetUser] = await db
      .insert(users)
      .values({
        uid: 'seed-scout-harpreet',
        email: 'harpreet.gill@drona.in',
        fullName: 'Coach Harpreet Singh Gill',
        role: 'scout',
        avatarUrl: '/src/assets/images/drona_hero_india_track_1795425395919.jpg',
        isSeed: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { fullName: 'Coach Harpreet Singh Gill' },
      })
      .returning();

    await db
      .insert(users)
      .values([
        {
          uid: 'seed-guardian-rajesh',
          email: 'rajesh.sharma@drona.in',
          fullName: 'Rajesh Sharma',
          role: 'guardian',
          isSeed: true,
        },
        {
          uid: 'seed-admin-priya',
          email: 'compliance@drona.in',
          fullName: 'Priya Iyer',
          role: 'admin',
          isSeed: true,
        },
      ])
      .onConflictDoNothing();

    // 2. Seed Indian Athlete Profiles
    const [ananyaProfile] = await db
      .insert(athleteProfiles)
      .values({
        userId: ananyaUser.id,
        sport: 'Athletics',
        position: '100m & 200m Sprinter',
        age: 17,
        region: 'Pune, Maharashtra',
        heightCm: 168,
        bio: 'Grassroots sprinter training at Balewadi District Stadium with explosive block clearance and strong speed endurance. Personal bests of 11.74s (100m) and 24.08s (200m) in state federation meets.',
        achievements: [
          '11.74s Electronic 100m Personal Best — Khelo India Youth Trials (2026)',
          '24.08s 200m Maharashtra State U-19 Silver Medallist',
          'Sub-1.84s 10m Flying Split at Pune Open Combine',
        ],
        coverImageUrl: '/src/assets/images/drona_athlete_sprinter_1795425395634.jpg',
        requireManualApproval: true,
      })
      .returning();

    const [arjunProfile] = await db
      .insert(athleteProfiles)
      .values({
        userId: arjunUser.id,
        sport: 'Athletics',
        position: '400m Sprint & Hurdles',
        age: 18,
        region: 'Panipat, Haryana',
        heightCm: 182,
        bio: 'District-level 400m and 400m hurdles runner from Panipat Sports Complex aiming for SAI National Centre of Excellence selection. Open to verified Athletics scouts across India.',
        achievements: [
          '47.92s 400m Haryana State Junior Champion (2026)',
          '52.38s 400m Hurdles North Zone Gold Medallist',
          'National School Games Finalist (SGFI)',
        ],
        coverImageUrl: '/src/assets/images/drona_hero_india_track_1795425395919.jpg',
        requireManualApproval: false,
      })
      .returning();

    const [rohanProfile] = await db
      .insert(athleteProfiles)
      .values({
        userId: rohanUser.id,
        sport: 'Cricket',
        position: 'Right-Arm Fast Bowler',
        age: 17,
        region: 'Bengaluru, Karnataka',
        heightCm: 185,
        bio: 'High-arm seam and outswing pace bowler clocking 136 km/h consistently in KSCA inter-district red-ball fixtures. Clean front-foot brace and repeatable wrist position at release.',
        achievements: [
          'KSCA U-19 Inter-District Highest Wicket-Taker (34 wickets in 7 matches)',
          '136.4 km/h Peak Speed Recorded at Alur Pace Camp',
          'Cooch Behar Trophy Karnataka Probables Shortlist',
        ],
        coverImageUrl: '/src/assets/images/drona_athlete_cricket_1795425397619.jpg',
        requireManualApproval: true,
      })
      .returning();

    const [kavyaProfile] = await db
      .insert(athleteProfiles)
      .values({
        userId: kavyaUser.id,
        sport: 'Badminton',
        position: "Women's Singles",
        age: 16,
        region: 'Kochi, Kerala',
        heightCm: 170,
        bio: 'Aggressive net-control and steep cross-court smash singles player training in Ernakulam. Ranked Top 12 in All-India Junior Girls Singles with rapid split-step recovery.',
        achievements: [
          'All-India Junior Ranking Tournament Semifinalist (2026)',
          'Kerala State Sub-Junior & Junior Double Gold Medallist',
          'South Zone Inter-State Championship Best Player',
        ],
        coverImageUrl: '/src/assets/images/drona_athlete_badminton_1795425393477.jpg',
        requireManualApproval: false,
      })
      .returning();

    // 3. Seed Athlete PII (strictly segregated table)
    await db.insert(athletePii).values([
      {
        athleteProfileId: ananyaProfile.id,
        fullAddress: 'Flat 304, Sahyadri Enclave, Baner Road, Pune, Maharashtra 411045',
        phoneNumber: '+91 98220 44182',
        emergencyContactName: 'Sunita Deshmukh (Mother)',
        emergencyContactPhone: '+91 98220 44119',
      },
      {
        athleteProfileId: arjunProfile.id,
        fullAddress: 'House 118, Sector 13-17 HUDA, Panipat, Haryana 132103',
        phoneNumber: '+91 94162 71094',
        emergencyContactName: 'Suresh Choudhary (Father)',
        emergencyContactPhone: '+91 94162 71002',
      },
      {
        athleteProfileId: rohanProfile.id,
        fullAddress: 'No. 42, 4th Cross, Malleswaram, Bengaluru, Karnataka 560003',
        phoneNumber: '+91 98451 62390',
        emergencyContactName: 'Prakash Kulkarni (Father)',
        emergencyContactPhone: '+91 98451 62311',
      },
      {
        athleteProfileId: kavyaProfile.id,
        fullAddress: '14/289 Panampilly Nagar, Ernakulam, Kochi, Kerala 682036',
        phoneNumber: '+91 94471 38219',
        emergencyContactName: 'Lakshmi Nair (Mother)',
        emergencyContactPhone: '+91 94471 38204',
      },
    ]);

    // 4. Seed Medals & Certificates
    await db.insert(athleteMedals).values([
      {
        athleteProfileId: ananyaProfile.id,
        title: '100m Youth Girls — Gold Medal',
        competition: 'Khelo India West Zone Athletics Trials',
        tier: 'Gold',
        year: 2026,
      },
      {
        athleteProfileId: ananyaProfile.id,
        title: '200m U-19 Finals — Silver Medal',
        competition: 'Maharashtra State Junior Athletics Meet',
        tier: 'Silver',
        year: 2025,
      },
      {
        athleteProfileId: arjunProfile.id,
        title: '400m Hurdles — Gold Medal',
        competition: 'North Zone Junior Athletics Championship',
        tier: 'Gold',
        year: 2026,
      },
      {
        athleteProfileId: rohanProfile.id,
        title: 'Best Fast Bowler — Selection Award',
        competition: 'KSCA U-19 Inter-District Red-Ball Tournament',
        tier: 'Selection',
        year: 2026,
      },
      {
        athleteProfileId: rohanProfile.id,
        title: 'South Zone Pace Talent — Silver Trophy',
        competition: 'Bengaluru Regional Academy Cup',
        tier: 'Silver',
        year: 2025,
      },
      {
        athleteProfileId: kavyaProfile.id,
        title: "U-17 Girls Singles — Gold Medal",
        competition: 'Kerala State Junior Badminton Championship',
        tier: 'Gold',
        year: 2026,
      },
      {
        athleteProfileId: kavyaProfile.id,
        title: 'All-India Junior Ranking Semifinalist',
        competition: 'BAI National Junior Ranking Series, Hyderabad',
        tier: 'Selection',
        year: 2025,
      },
    ]);

    // 5. Seed AI Performance Trials
    await db.insert(performanceTrials).values([
      {
        athleteProfileId: ananyaProfile.id,
        title: 'Balewadi 100m Block Start & Drive Phase',
        drillType: '100m Block Acceleration',
        thumbnailUrl: '/src/assets/images/drona_athlete_sprinter_1795425395634.jpg',
        recordedDate: '2026-10-18',
        metricsJson: {
          overallIndex: 91.4,
          speedTempo: 94,
          explosivePower: 92,
          formMechanics: 91,
          agilityBalance: 88,
          consistency: 90,
          summary:
            'Strong low shin-angle projection through the first 25 metres with minimal vertical oscillation and balanced arm-drive symmetry across acceleration frames.',
          keyFindings: [
            'First-step ground contact time estimated at 0.174s with clean triple extension.',
            'Torso rise transitions smoothly from 46 deg to upright sprint posture by 30m.',
            'Minor lateral foot flare on right strike at 40m transition phase.',
          ],
          recommendedDrills: [
            'Resisted 20m sled starts emphasizing straight-line forefoot ground contact.',
            'Wicket runs spaced at 1.85m to reinforce front-side knee recovery.',
          ],
          jointAngles: [
            { label: 'Shin Projection', value: 46, benchmark: 45, unit: 'deg' },
            { label: 'Knee Drive Peak', value: 89, benchmark: 90, unit: 'deg' },
            { label: 'Trunk Lean 10m', value: 52, benchmark: 50, unit: 'deg' },
            { label: 'Arm Symmetry', value: 94, benchmark: 92, unit: '%' },
          ],
          analyzerModel: 'Drona Vision / Gemini 4',
        },
      },
      {
        athleteProfileId: ananyaProfile.id,
        title: '60m Flying Velocity & Mechanics Check',
        drillType: 'Flying 30m Velocity',
        thumbnailUrl: '/src/assets/images/drona_hero_india_track_1795425395919.jpg',
        recordedDate: '2026-09-09',
        metricsJson: {
          overallIndex: 88.2,
          speedTempo: 91,
          explosivePower: 87,
          formMechanics: 89,
          agilityBalance: 85,
          consistency: 87,
          summary:
            'High top-end stride frequency (4.55 strides/sec) with stable pelvic neutrality during max-velocity upright running.',
          keyFindings: [
            'Consistent ankle dorsiflexion prior to touchdown maintains elastic return.',
            'Slight shoulder elevation observed during final 15 metres under fatigue.',
          ],
          recommendedDrills: [
            'Relaxed 30m fly sprints focusing on neutral jaw and shoulder drop.',
            'Straight-leg bounds for posterior chain stiffness.',
          ],
          jointAngles: [
            { label: 'Shin Projection', value: 49, benchmark: 45, unit: 'deg' },
            { label: 'Knee Drive Peak', value: 86, benchmark: 90, unit: 'deg' },
            { label: 'Trunk Lean 10m', value: 55, benchmark: 50, unit: 'deg' },
            { label: 'Arm Symmetry', value: 91, benchmark: 92, unit: '%' },
          ],
          analyzerModel: 'Drona Vision / Gemini 4',
        },
      },
      {
        athleteProfileId: arjunProfile.id,
        title: 'Panipat 400m Hurdles Rhythm & Clearance Trial',
        drillType: 'Hurdle Clearance Mechanics',
        thumbnailUrl: '/src/assets/images/drona_hero_india_track_1795425395919.jpg',
        recordedDate: '2026-10-12',
        metricsJson: {
          overallIndex: 88.4,
          speedTempo: 89,
          explosivePower: 90,
          formMechanics: 88,
          agilityBalance: 86,
          consistency: 89,
          summary:
            'Crisp lead-leg snap down over barriers 1 through 6 with compact trail-leg hip clearance and minimal horizontal braking on touchdown.',
          keyFindings: [
            'Lead-leg touchdown stays within 1.12m past barrier plane.',
            'Consistent 13-step cadence maintained through curve entry.',
          ],
          recommendedDrills: [
            'Alternate-leg 5-step rhythm drills to sharpen non-dominant takeoff.',
            'Single-leg plyometric hurdle hops for hip-flexor power.',
          ],
          jointAngles: [
            { label: 'Takeoff Knee', value: 162, benchmark: 165, unit: 'deg' },
            { label: 'Trunk Dip', value: 38, benchmark: 35, unit: 'deg' },
            { label: 'Trail Hip Clear', value: 91, benchmark: 90, unit: '%' },
            { label: 'Cadence Index', value: 89, benchmark: 85, unit: '%' },
          ],
          analyzerModel: 'Drona Vision / Gemini 4',
        },
      },
      {
        athleteProfileId: rohanProfile.id,
        title: 'Alur Pace Bowling Delivery Stride & Seam Release',
        drillType: 'Fast Bowling Kinematics',
        thumbnailUrl: '/src/assets/images/drona_athlete_cricket_1795425397619.jpg',
        recordedDate: '2026-10-21',
        metricsJson: {
          overallIndex: 90.2,
          speedTempo: 91,
          explosivePower: 93,
          formMechanics: 90,
          agilityBalance: 88,
          consistency: 89,
          summary:
            'Strong braced front leg at back-foot-to-front-foot impulse transfer generates high release velocity with minimal lumbar counter-rotation.',
          keyFindings: [
            'Front-knee extension holds steady at 166 deg through ball release.',
            'High-arm bowling slot maintains upright seam presentation at 136 km/h.',
            'Slight non-bowling arm pull-down drift on yorker length deliveries.',
          ],
          recommendedDrills: [
            'Target-cone front-arm alignment drill to keep chest square longer.',
            'Single-leg eccentric drop-landings for front-leg braking strength.',
          ],
          jointAngles: [
            { label: 'Front Knee Brace', value: 166, benchmark: 165, unit: 'deg' },
            { label: 'Hip-Shoulder Sep', value: 92, benchmark: 88, unit: '%' },
            { label: 'Wrist Seam Align', value: 94, benchmark: 90, unit: '%' },
            { label: 'Run-Up Rhythm', value: 89, benchmark: 87, unit: '%' },
          ],
          analyzerModel: 'Drona Vision / Gemini 4',
        },
      },
      {
        athleteProfileId: kavyaProfile.id,
        title: 'Kochi Indoor Court Lunge & Smash Recovery Trial',
        drillType: 'Badminton Footwork & Lunge',
        thumbnailUrl: '/src/assets/images/drona_athlete_badminton_1795425393477.jpg',
        recordedDate: '2026-10-29',
        metricsJson: {
          overallIndex: 91.1,
          speedTempo: 92,
          explosivePower: 89,
          formMechanics: 91,
          agilityBalance: 94,
          consistency: 90,
          summary:
            'Explosive split-step timing and deep front-court lunge balance enable immediate push-back to base position with compact overhead racket preparation.',
          keyFindings: [
            'Split-step initiation aligns cleanly with opponent shuttle contact.',
            'Deep heel-to-toe front lunge maintains upright spine stability.',
            'Rapid forearm pronation generates steep cross-court smash trajectory.',
          ],
          recommendedDrills: [
            'Six-corner shadow footwork with metronome split-step cues.',
            'Multi-shuttle net-kill to rear-court jump-smash transition blocks.',
          ],
          jointAngles: [
            { label: 'Lunge Knee Track', value: 94, benchmark: 90, unit: '%' },
            { label: 'Elbow Prep Angle', value: 89, benchmark: 90, unit: 'deg' },
            { label: 'Base Recovery', value: 93, benchmark: 88, unit: '%' },
            { label: 'Split-Step Burst', value: 92, benchmark: 87, unit: '%' },
          ],
          analyzerModel: 'Drona Vision / Gemini 4',
        },
      },
    ]);

    // 6. Seed Indian Scout / Coach Profiles
    const [vikramScout] = await db
      .insert(scoutProfiles)
      .values({
        userId: vikramUser.id,
        organization: 'SAI National Athletics & Cricket Wing',
        specializedSports: ['Athletics', 'Cricket'],
        licenseNumber: 'NIS-PATIALA-L3-7482',
        academyId: 'SAI-NSNIS-204',
        credentialNotes:
          'NIS Patiala Diploma in Sports Coaching (Athletics) & NCA Level-2 Pace Bowling Specialist. Verified SAI Talent Identification Panel Member.',
        verificationStatus: 'verified',
        currentlyTrainingCount: 18,
        totalTrainedCount: 146,
        bio: 'Identifying overlooked district and taluka-level sprinters and fast bowlers across Maharashtra, Karnataka, and Haryana for national residential academies and Khelo India scholarships.',
        region: 'Bengaluru, Karnataka',
      })
      .returning();

    await db.insert(scoutProfiles).values({
      userId: meeraUser.id,
      organization: 'Southern Shuttle & Court Academy',
      specializedSports: ['Badminton', 'Kabaddi'],
      licenseNumber: 'BAI-COACH-L2-3190',
      academyId: 'SSCA-HYD-088',
      credentialNotes:
        'Badminton Association of India Level-2 Certified Coach and Telangana Junior Selection Coordinator. Submitted federation ID for verification review.',
      verificationStatus: 'pending',
      currentlyTrainingCount: 12,
      totalTrainedCount: 78,
      bio: 'Developing grassroots singles badminton and youth kabaddi athletes across Kerala, Telangana, and Andhra Pradesh with modern footwork biomechanics.',
      region: 'Hyderabad, Telangana',
    });

    const [harpreetScout] = await db
      .insert(scoutProfiles)
      .values({
        userId: harpreetUser.id,
        organization: 'Punjab & Haryana High-Performance Athletics Centre',
        specializedSports: ['Athletics', 'Kabaddi'],
        licenseNumber: 'AFI-CERT-55219',
        academyId: 'PHHPAC-112',
        credentialNotes:
          'Athletics Federation of India Certified Sprint & Throws Coach and former National Camp selector at NSNIS Patiala.',
        verificationStatus: 'verified',
        currentlyTrainingCount: 22,
        totalTrainedCount: 194,
        bio: 'Scouting rural akhadas and district tracks across North India to bring structured sports science and injury-preventive kinematics to emerging medal prospects.',
        region: 'Patiala, Punjab',
      })
      .returning();

    // 7. Seed Scout Selection Sessions / Campaigns Showcase Gallery
    await db.insert(scoutSessions).values([
      {
        scoutProfileId: vikramScout.id,
        title: 'Khelo India South Zone Sprint & Agility Trials',
        sport: 'Athletics',
        sessionDate: '2026-09-24',
        location: 'Sree Kanteerava Stadium, Bengaluru',
        athletesEvaluated: 64,
        athletesSelected: 9,
        featuredStudentName: 'Siddharth Nair (U-19 100m)',
        featuredPerformance:
          'Improved 100m time from 11.36s to 10.78s across 10 months; inducted into SAI Bengaluru NCOE squad.',
        summary:
          'Electronic timing gate and high-speed video kinematics camp for unattached district sprinters from Karnataka, Maharashtra, and Tamil Nadu.',
        imageUrl: '/src/assets/images/drona_scout_india_camp_1795425409656.jpg',
      },
      {
        scoutProfileId: vikramScout.id,
        title: 'Karnataka Grassroots Fast-Bowling Identification Camp',
        sport: 'Cricket',
        sessionDate: '2026-07-14',
        location: 'KSCA Alur Grounds, Bengaluru',
        athletesEvaluated: 58,
        athletesSelected: 8,
        featuredStudentName: 'Devansh Joshi (U-19 Pace)',
        featuredPerformance:
          'Added 7 km/h release pace (131 to 138 km/h) after front-foot alignment cycle; selected for State U-19 squad.',
        summary:
          'Two-day speed-gun and side-on delivery stride biomechanical assessment for district red-ball seam bowlers.',
        imageUrl: '/src/assets/images/drona_athlete_cricket_1795425397619.jpg',
      },
      {
        scoutProfileId: harpreetScout.id,
        title: 'North India Rural Track & Speed Identification Camp',
        sport: 'Athletics',
        sessionDate: '2026-08-19',
        location: 'NSNIS Sports Complex, Patiala',
        athletesEvaluated: 72,
        athletesSelected: 12,
        featuredStudentName: 'Simranjeet Kaur (400m)',
        featuredPerformance:
          'Clocked 53.48s at Federation Cup Junior Trials and earned Khelo India Residential Scholarship.',
        summary:
          'Open rural district trials combining 30m flying splits with pose-kinematics video feedback for emerging North Indian track athletes.',
        imageUrl: '/src/assets/images/drona_hero_india_track_1795425395919.jpg',
      },
    ]);

    // 8. Seed 1 Direct Message thread between Coach Vikram Rathore & Arjun Choudhary (open Athletics athlete)
    await db.insert(directMessages).values([
      {
        athleteUserId: arjunUser.id,
        scoutUserId: vikramUser.id,
        senderUserId: vikramUser.id,
        body: 'Namaste Arjun — I reviewed your Panipat 400m hurdles clearance trial on Drona. Your 13-step rhythm through hurdle six is right on national junior benchmark. Would you and your father be available for our December Bengaluru SAI evaluation camp?',
      },
      {
        athleteUserId: arjunUser.id,
        scoutUserId: vikramUser.id,
        senderUserId: arjunUser.id,
        body: 'Thank you Coach Rathore! My father and I checked your Kanteerava showcase results and would be honoured to attend the December camp.',
      },
    ]);
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Failed to initialize platform data.', { cause: error });
  }
}
