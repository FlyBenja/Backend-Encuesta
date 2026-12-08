import { z } from 'zod';
export const text = (max: number) => z.string().trim().min(1).max(max);
export const contactSchema = z.object({
  firstName: text(80), lastName: text(100), address: text(200), neighborhood: text(100), neighborhoodId: z.number().int().positive().max(2147483647).optional(),
  phone: z.string().trim().regex(/^\+?[0-9\s-]{8,18}$/, 'Número telefónico inválido')
}).strict();
export const coordinatesSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180)
}).strict();
export const surveySchema = z.object({
  candidateId: z.number().int().positive().max(2147483647),
  consentSurvey: z.literal(true)
}).strict();
export const contactSubmissionSchema = z.object({
  consentContact: z.literal(true), contact: contactSchema,
  coordinates: coordinatesSchema.optional(), consentLocation: z.boolean().optional()
}).strict().refine(value => value.coordinates ? value.consentLocation === true : value.consentLocation !== true, {
  message: 'La ubicación requiere autorización expresa y ambas coordenadas', path: ['consentLocation']
});
export const unifiedSurveySchema = z.object({
  candidateId: z.number().int().positive().max(2147483647),
  consentSurvey: z.literal(true),
  contact: contactSchema.optional(),
  consentTerritory: z.literal(true).optional(),
  coordinates: coordinatesSchema.optional(),
  consentLocation: z.boolean().optional()
}).strict()
  .refine(value => value.coordinates ? value.consentLocation === true : value.consentLocation !== true, {
    message: 'La ubicación requiere autorización expresa y ambas coordenadas', path: ['consentLocation']
  })
  .refine(value => !value.consentTerritory || !!value.coordinates, { message: 'El conteo territorial requiere ubicación autorizada' })
  .refine(value => value.contact || (!value.coordinates && value.consentLocation !== true), {
    message: 'Los datos de contacto son obligatorios si enviás ubicación', path: ['contact']
  });
