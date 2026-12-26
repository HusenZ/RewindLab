import { randomUUID } from 'node:crypto';
import { AppError } from './errors.mjs';
export class ReplayRepository {
  constructor(db) { this.db = db; }
  create(name, dataset, result) { const id = randomUUID(); const createdAt = new Date().toISOString(); this.db.prepare('INSERT INTO replays (id, name, status, dataset_json, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, name, result.status, JSON.stringify(dataset), JSON.stringify(result), createdAt); return this.get(id); }
  list() { return this.db.prepare('SELECT id, name, status, created_at AS createdAt FROM replays ORDER BY created_at DESC').all(); }
  get(id) { const row = this.db.prepare('SELECT id, name, status, dataset_json AS datasetJson, result_json AS resultJson, created_at AS createdAt FROM replays WHERE id = ?').get(id); if (!row) throw new AppError(404, 'NOT_FOUND', 'Replay not found.'); const { datasetJson, resultJson, ...summary } = row; return { ...summary, dataset: JSON.parse(datasetJson), result: JSON.parse(resultJson) }; }
}
