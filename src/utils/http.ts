import type { Response } from 'express';
export function error(res: Response, msg: string, code = 400) { return res.status(code).json({ error: msg }); }
