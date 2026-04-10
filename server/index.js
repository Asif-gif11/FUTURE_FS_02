const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

let leads = [
  {
    id: 'ld-1001',
    name: 'Avery Cole',
    email: 'avery@northpeak.io',
    phone: '+1 (415) 555-0138',
    message: 'Looking for a product-led growth revamp and a new onboarding flow.',
    status: 'New',
    receivedAt: '2026-04-07T14:12:00Z',
    notes: '',
  },
  {
    id: 'ld-1002',
    name: 'Priya Nair',
    email: 'priya@lumenlabs.co',
    phone: '+1 (646) 555-0192',
    message: 'Need a scalable CRM integration with HubSpot and custom automations.',
    status: 'Contacted',
    receivedAt: '2026-04-06T09:40:00Z',
    notes: 'Scheduled a discovery call for Friday.',
  },
];

const makeId = () => `ld-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

app.get('/api/leads', (req, res) => {
  res.json(leads);
});

app.post('/api/leads', (req, res) => {
  const { name, email, phone, message } = req.body;
  if (!name || !email || !phone || !message) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  const newLead = {
    id: makeId(),
    name,
    email,
    phone,
    message,
    status: 'New',
    receivedAt: new Date().toISOString(),
    notes: '',
  };

  leads = [newLead, ...leads];
  return res.status(201).json(newLead);
});

app.patch('/api/leads/:id', (req, res) => {
  const { id } = req.params;
  const { status, notes } = req.body;

  let updated = null;
  leads = leads.map((lead) => {
    if (lead.id !== id) return lead;
    updated = {
      ...lead,
      status: status || lead.status,
      notes: typeof notes === 'string' ? notes : lead.notes,
    };
    return updated;
  });

  if (!updated) {
    return res.status(404).json({ error: 'Lead not found.' });
  }

  return res.json(updated);
});

app.listen(PORT, () => {
  console.log(`CRM API running on http://localhost:${PORT}`);
});
