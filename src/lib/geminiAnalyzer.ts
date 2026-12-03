import { GoogleGenAI, Type } from '@google/genai';
import { computeOverallPerformanceIndex } from './accessControl.ts';
import type { TrialAnalysisMetrics } from '../db/schema.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run live AI video analysis.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface AnalyzeTrialInput {
  sport: string;
  position: string;
  drillType: string;
  title: string;
  athleteAge: number;
  notes?: string;
  frameBase64?: string;
  frameMimeType?: string;
}

export async function analyzeTrialPerformanceWithGemini(
  input: AnalyzeTrialInput
): Promise<TrialAnalysisMetrics> {
  const ai = getGeminiClient();

  const promptText = [
    `You are an elite Indian sports biomechanics and talent-identification analyst for Drona evaluating a grassroots/emerging athlete trial submission against national youth federation benchmarks.`,
    `Sport: ${input.sport}`,
    `Position / Discipline: ${input.position}`,
    `Athlete Age: ${input.athleteAge}`,
    `Drill / Trial Title: ${input.title}`,
    `Drill Category: ${input.drillType}`,
    input.notes ? `Trial Context & Timing Notes: ${input.notes}` : '',
    input.frameBase64
      ? `A keyframe image extracted from the athlete's trial video is attached. Analyze posture, limb alignment, ground-contact mechanics, balance, and movement efficiency visible in the frame alongside the drill context.`
      : `Evaluate the submitted drill parameters and timing/biomechanical notes rigorously to produce a structured scouting assessment.`,
    `Return realistic, disciplined scouting scores between 55 and 98 (do not inflate scores artificially), 3 concise technical findings, 2 concrete coaching drills, and 4 sport-specific kinematic joint/angle benchmarks.`,
  ]
    .filter(Boolean)
    .join('\n');

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (input.frameBase64 && input.frameMimeType) {
    parts.push({
      inlineData: {
        mimeType: input.frameMimeType,
        data: input.frameBase64,
      },
    });
  }
  parts.push({ text: promptText });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction:
        'You are a strict sports science video biomechanics evaluator. Provide objective, concise, actionable telemetry in strict JSON matching the requested schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          speedTempo: { type: Type.NUMBER, description: 'Score 0-100 for speed, cadence, and tempo.' },
          explosivePower: { type: Type.NUMBER, description: 'Score 0-100 for acceleration and force output.' },
          formMechanics: { type: Type.NUMBER, description: 'Score 0-100 for posture, joint angles, and movement economy.' },
          agilityBalance: { type: Type.NUMBER, description: 'Score 0-100 for stability, braking, and change of direction.' },
          consistency: { type: Type.NUMBER, description: 'Score 0-100 for repeatability and technical composure.' },
          summary: { type: Type.STRING, description: 'Two-sentence biomechanical summary.' },
          keyFindings: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Three concrete biomechanical observations.',
          },
          recommendedDrills: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Two targeted training drills.',
          },
          jointAngles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                value: { type: Type.NUMBER },
                benchmark: { type: Type.NUMBER },
                unit: { type: Type.STRING },
              },
            },
            description: 'Four key kinematic metrics compared to elite youth benchmarks.',
          },
        },
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('AI analysis returned an empty response. Please try again.');
  }

  const parsed = JSON.parse(rawText) as Omit<
    TrialAnalysisMetrics,
    'overallIndex' | 'analyzerModel'
  >;

  const overallIndex = computeOverallPerformanceIndex({
    speedTempo: parsed.speedTempo,
    explosivePower: parsed.explosivePower,
    formMechanics: parsed.formMechanics,
    agilityBalance: parsed.agilityBalance,
    consistency: parsed.consistency,
  });

  return {
    overallIndex,
    speedTempo: Math.round(parsed.speedTempo),
    explosivePower: Math.round(parsed.explosivePower),
    formMechanics: Math.round(parsed.formMechanics),
    agilityBalance: Math.round(parsed.agilityBalance),
    consistency: Math.round(parsed.consistency),
    summary: parsed.summary || 'Biomechanical assessment completed.',
    keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings.slice(0, 4) : [],
    recommendedDrills: Array.isArray(parsed.recommendedDrills)
      ? parsed.recommendedDrills.slice(0, 3)
      : [],
    jointAngles: Array.isArray(parsed.jointAngles) ? parsed.jointAngles.slice(0, 4) : [],
    analyzerModel: 'Drona Vision / Gemini 4',
  };
}
