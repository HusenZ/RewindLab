import { AppError } from './errors.mjs';
import { replayDataset } from './replay-core.mjs';
export class ReplayService {
  constructor(repository) { this.repository = repository; }
  list() { return this.repository.list(); }
  get(id) { return this.repository.get(id); }
  run(input) { if (!input?.name || typeof input.name !== 'string' || !input.name.trim()) throw new AppError(400, 'VALIDATION_ERROR', 'name is required.'); const result = replayDataset(input.dataset); return this.repository.create(input.name.trim(), input.dataset, result); }
}
