import { AppError } from './errors.mjs';

const volatileDefaults = new Set(['timestamp', 'createdAt', 'updatedAt', 'requestId', 'traceId', 'generatedAt']);
const clone = (value) => structuredClone(value);

function pathParts(path) {
  if (typeof path !== 'string' || !path || path.split('.').some(part => !/^[A-Za-z0-9_-]+$/.test(part))) throw new AppError(400, 'INVALID_PATH', `Invalid state path: ${path}`);
  return path.split('.');
}

function getAt(state, parts) { return parts.reduce((current, part) => current == null ? undefined : current[part], state); }
function parentAt(state, parts, create = false) { let current = state; for (const part of parts.slice(0, -1)) { if (current[part] === undefined && create) current[part] = {}; current = current[part]; if (!current || typeof current !== 'object') throw new AppError(400, 'INVALID_OPERATION', `Cannot traverse state path: ${parts.join('.')}`); } return current; }

function applyOperation(state, operation) {
  if (!operation || typeof operation !== 'object') throw new AppError(400, 'INVALID_OPERATION', 'Each event operation must be an object.');
  const parts = pathParts(operation.path);
  const parent = parentAt(state, parts, operation.op !== 'delete'); const key = parts.at(-1);
  if (operation.op === 'set') parent[key] = clone(operation.value);
  else if (operation.op === 'increment') { if (typeof parent[key] !== 'number' || typeof operation.value !== 'number') throw new AppError(400, 'INVALID_OPERATION', `Increment requires numeric values at ${operation.path}.`); parent[key] += operation.value; }
  else if (operation.op === 'delete') { if (parent && typeof parent === 'object') delete parent[key]; }
  else if (operation.op === 'append') { if (!Array.isArray(parent[key])) parent[key] = []; parent[key].push(clone(operation.value)); }
  else throw new AppError(400, 'INVALID_OPERATION', `Unsupported operation: ${operation.op}`);
}

function canonical(value, volatile, path = '') {
  if (Array.isArray(value)) return value.map((item, index) => canonical(item, volatile, `${path}[${index}]`));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).filter(key => !volatile.has(key) && !volatile.has(`${path}.${key}`)).sort().map(key => [key, canonical(value[key], volatile, path ? `${path}.${key}` : key)]));
}

function firstDifference(expected, actual, path = '$') {
  if (Object.is(expected, actual)) return null;
  if (typeof expected !== typeof actual || expected === null || actual === null) return { path, expected, actual };
  if (Array.isArray(expected) || Array.isArray(actual)) {
    if (!Array.isArray(expected) || !Array.isArray(actual) || expected.length !== actual.length) return { path, expected, actual };
    for (let i = 0; i < expected.length; i++) { const difference = firstDifference(expected[i], actual[i], `${path}[${i}]`); if (difference) return difference; }
    return null;
  }
  if (typeof expected === 'object') {
    const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
    for (const key of [...keys].sort()) { const difference = firstDifference(expected[key], actual[key], `${path}.${key}`); if (difference) return difference; }
    return null;
  }
  return { path, expected, actual };
}

function validateDataset(dataset) {
  if (!dataset || typeof dataset !== 'object') throw new AppError(400, 'INVALID_DATASET', 'Replay dataset must be an object.');
  if (!dataset.initialState || typeof dataset.initialState !== 'object') throw new AppError(400, 'INVALID_DATASET', 'initialState must be an object.');
  if (!Array.isArray(dataset.events)) throw new AppError(400, 'INVALID_DATASET', 'events must be an array.');
  if (!dataset.expectedState || typeof dataset.expectedState !== 'object') throw new AppError(400, 'INVALID_DATASET', 'expectedState must be an object.');
}

export function replayDataset(dataset) {
  validateDataset(dataset);
  const volatile = new Set([...volatileDefaults, ...(dataset.volatileFields || [])]);
  const warnings = []; const seen = new Set(); const deduped = [];
  for (const event of dataset.events) {
    if (!event?.id || !event?.occurredAt || !Array.isArray(event.operations)) throw new AppError(400, 'INVALID_EVENT', 'Each event needs id, occurredAt and operations.');
    if (seen.has(event.id)) { warnings.push({ type: 'duplicate', eventId: event.id, message: 'Duplicate event ignored.' }); continue; }
    if (Number.isNaN(Date.parse(event.occurredAt))) throw new AppError(400, 'INVALID_EVENT', `Invalid occurredAt for event ${event.id}.`);
    seen.add(event.id); deduped.push(event);
  }
  const ordered = [...deduped].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt) || (a.sequence ?? 0) - (b.sequence ?? 0) || a.id.localeCompare(b.id));
  const sequence = ordered.map(event => event.sequence).filter(Number.isInteger);
  for (let i = 1; i < sequence.length; i++) if (sequence[i] > sequence[i - 1] + 1) warnings.push({ type: 'missing', from: sequence[i - 1] + 1, to: sequence[i] - 1, message: 'Sequence gap detected.' });
  const state = clone(dataset.initialState); const timeline = [];
  for (const event of ordered) { for (const operation of event.operations) applyOperation(state, operation); timeline.push({ eventId: event.id, occurredAt: event.occurredAt, state: canonical(state, volatile) }); }
  const expected = canonical(dataset.expectedState, volatile); const actual = canonical(state, volatile); const difference = firstDifference(expected, actual);
  return { status: difference ? 'diverged' : 'equal', processedEvents: ordered.length, ignoredDuplicates: dataset.events.length - deduped.length, warnings, firstDivergence: difference, expectedState: expected, actualState: actual, timeline };
}
