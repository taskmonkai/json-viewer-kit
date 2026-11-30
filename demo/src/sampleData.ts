export const sampleData = {
  company: 'Acme Corp',
  website: 'https://example.com',
  founded: '2011-04-01T00:00:00Z',
  status: 'active',
  logo: 'https://placehold.co/120x40/png?text=Acme',
  address: {
    street: '221B Baker Street',
    city: 'London',
    country: 'UK',
  },
  tags: ['saas', 'b2b', 'analytics'],
  employees: [
    { id: 1, name: 'Alice', role: 'Engineer', email: 'alice@example.com', active: true },
    { id: 2, name: 'Bob', role: 'Designer', email: 'bob@example.com', active: false },
    { id: 3, name: 'Carol', role: 'Manager', email: 'carol@example.com', active: true },
  ],
  offices: [
    { city: 'London', headcount: 42, phone: '+44 20 7946 0000' },
    { city: 'Bangalore', headcount: 87, phone: '+91 80 0000 0000' },
  ],
  internal: { apiKeyId: 'k_123', createdBy: 'system' },
};
