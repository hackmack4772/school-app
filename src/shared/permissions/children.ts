// A parent's children in the current school (one login, several children).
export type Child = { studentId: string; name: string; className: string }

// TODO(backend): replace with GET /schools/:schoolId/me/children when the guardian endpoint exists
export async function fetchMyChildren(_schoolId: string): Promise<Child[]> {
  return [
    { studentId: '7c9e6679-0000-4000-8000-000000000101', name: 'Anaya', className: 'Class 3 A' },
    { studentId: '7c9e6679-0000-4000-8000-000000000102', name: 'Vihaan', className: 'Class 6 B' },
  ]
}
