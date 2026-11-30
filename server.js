// server.js - Node.js Backend for Bytethyme
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// In-memory order list (acting as your database)
let kdsTickets = [
  {
    id: 'BT-407',
    channel: 'Table 12 · Apple Pay',
    items: ['1× Wood-Fired Truffle Thyme Flatbread', '1× Yuzu & Fresh Thyme Spritz'],
    status: 'firing',
    elapsed: '4 min'
  },
  {
    id: 'BT-408',
    channel: 'Direct Pickup · Card',
    items: ['1× Charred Harissa Chicken Bowl'],
    status: 'new',
    elapsed: '1 min'
  }
];

// Connected clients for real-time live updates (SSE: Server-Sent Events)
let clients = [];

// 1. Endpoint for Kitchen and Diner screens to listen for live updates
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  clients.push(res);
  // Send current tickets immediately upon connection
  res.write(`data: ${JSON.stringify({ type: 'INIT', tickets: kdsTickets })}\n\n`);

  req.on('close', () => {
    clients = clients.filter(c => c !== res);
  });
});

function broadcast(data) {
  clients.forEach(client => client.write(`data: ${JSON.stringify(data)}\n\n`));
}

// 2. GET all active tickets
app.get('/api/orders', (req, res) => {
  res.json(kdsTickets);
});

// 3. POST: Place a new order (called by diner phone)
app.post('/api/orders', (req, res) => {
  const { channel, items } = req.body;
  const newTicket = {
    id: `BT-${410 + kdsTickets.length}`,
    channel: channel || 'Table 12 · Apple Pay',
    items: items || [],
    status: 'new',
    elapsed: 'Just now'
  };

  kdsTickets.unshift(newTicket);
  // Broadcast new ticket to kitchen display instantly
  broadcast({ type: 'NEW_ORDER', ticket: newTicket, tickets: kdsTickets });

  res.status(201).json({ success: true, ticket: newTicket });
});

// 4. PATCH: Advance a ticket status (called by kitchen screen)
app.patch('/api/orders/:id/advance', (req, res) => {
  const ticket = kdsTickets.find(t => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

  if (ticket.status === 'new') {
    ticket.status = 'firing';
  } else if (ticket.status === 'firing') {
    ticket.status = 'ready';
  }

  // Broadcast update to all phones/screens
  broadcast({ type: 'STATUS_UPDATE', ticket: ticket, tickets: kdsTickets });
  res.json({ success: true, ticket });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🌿 Bytethyme backend running on port ${PORT}`));
