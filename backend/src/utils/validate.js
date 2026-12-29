// Small input validation helpers shared by routes and services.

export function parsePositiveInt(value, fieldName = 'value') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    const err = new Error(`${fieldName} must be a positive integer`);
    err.status = 400;
    throw err;
  }
  return num;
}

export function requireNonEmptyString(value, fieldName = 'value') {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    const err = new Error(`${fieldName} is required`);
    err.status = 400;
    throw err;
  }
  return trimmed;
}
