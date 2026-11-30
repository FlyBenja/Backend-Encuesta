import { z } from 'zod';
export const departments = [
  'Alta Verapaz', 'Baja Verapaz', 'Chimaltenango', 'Chiquimula', 'El Progreso',
  'Escuintla', 'Guatemala', 'Huehuetenango', 'Izabal', 'Jalapa', 'Jutiapa',
  'Petén', 'Quetzaltenango', 'Quiché', 'Retalhuleu', 'Sacatepéquez', 'San Marcos',
  'Santa Rosa', 'Sololá', 'Suchitepéquez', 'Totonicapán', 'Zacapa'
];
export const text = (max: number) => z.string().trim().min(1).max(max);
const departmentSchema = z.enum(departments as [string, ...string[]]);
export const contactSchema = z.object({
  firstName: text(80), lastName: text(100), address: text(200), neighborhood: text(100),
  phone: z.string().regex(/^\+?[0-9\s-]{8,18}$/, 'Número telefónico inválido')
}).strict();
export const surveySchema = z.object({
  candidateId: z.number().int().positive(),
  department: departmentSchema,
  municipality: text(100),
  consentSurvey: z.literal(true)
}).strict();
export const contactSubmissionSchema = z.object({
  department: departmentSchema, municipality: text(100), consentContact: z.literal(true), contact: contactSchema
}).strict();
