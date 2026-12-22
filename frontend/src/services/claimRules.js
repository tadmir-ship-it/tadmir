// Customer form rules (FR-01), the same as the server's: name, email, category and description are required.
// Returns error codes per field: 'missing' or 'format'. The form turns them into messages.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function validateClaimValues(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'missing';
  if (!values.email.trim()) errors.email = 'missing';
  else if (!EMAIL.test(values.email.trim())) errors.email = 'format';
  if (!values.category_id) errors.category_id = 'missing';
  if (!values.description.trim()) errors.description = 'missing';
  return errors;
}
