import { openDatabase, openContactsDatabase } from '../database/db.js';
import { dataDir, ADMIN_USER, ADMIN_PASSWORD } from './env.js';
export const db = openDatabase(dataDir, ADMIN_USER, ADMIN_PASSWORD);
export const contactDb = openContactsDatabase(dataDir);
