import { z } from 'zod';
export const text = (max: number) => z.string().trim().min(1).max(max);
const id=z.number().int().positive().max(2147483647);
export const territorySchema=z.object({department:text(100),municipality:text(100),neighborhoodId:id.optional()}).strict();
export const surveySchema=z.object({candidateId:id,consentSurvey:z.literal(true),territory:territorySchema}).strict();
export const contactSchema=z.object({firstName:text(80),lastName:text(100),phone:z.string().trim().regex(/^\+?[0-9\s-]{8,18}$/),territory:territorySchema}).strict();
export const contactSubmissionSchema=z.object({consentContact:z.literal(true),contact:contactSchema}).strict();
