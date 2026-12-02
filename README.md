# EscrowPay — Invoicing & Escrow Payment Portal (Frontend)

A responsive React web application for creating escrow-protected invoices, tracking payment milestones, and releasing funds upon service delivery. Built with React, Vite, Tailwind CSS, and Axios, connected to a Node.js/Express REST API and Paystack payment infrastructure.

- Live Frontend: https://escrow-invoice.vercel.app
- Live Backend API: https://escrow-invoice.onrender.com/api
- Backend Repository: https://github.com/Neekbillzz/escrow-invoice-app

---

## Features

- Authentication & Protected Routes: JWT-based user registration, login, and persistent session management (escrow_token via Axios request/response interceptors).
- Dashboard Overview: Real-time summary cards tracking Pending Payment, Held in Escrow, and Released Funds, alongside filterable invoice tables.
- Invoice Creation & Management: Create itemized invoices with escrow protection, share public payment links with clients, and inspect individual invoice details.
- Paystack Checkout Integration: Initialize Paystack transactions directly from an invoice and reflect automated webhook-verified payment status updates.
- Escrow Release & Audit Trail: Release held escrow funds upon completion and view a chronological Audit Log Timeline of invoice events (payment.initialized, charge.success, and fund release).

---

## Tech Stack

- Framework: React (Vite)
- Styling: Tailwind CSS
- HTTP Client: Axios (src/api/client.js)
- Routing: React Router

---

## Project Structure

```text
escrow-invoice-ui/
├── public/
├── src/
│   ├── api/
│   │   └── client.js              # Axios instance with baseURL & JWT interceptors
│   ├── pages/
│   │   ├── DashboardPage.jsx      # Summary metrics & invoice list
│   │   ├── CreateInvoicePage.jsx  # Itemized invoice creation form
│   │   ├── InvoiceDetailPage.jsx  # Payment initialization, escrow release & audit log
│   │   └── ...                    # Auth & public invoice payment views
│   ├── App.jsx                    # Application routes & layout
│   └── main.jsx                   # React entry point
├── .env                           # Local environment variables (gitignored)
├── index.html
├── package.json
└── vite.config.js
```

## Local Development

### 1.Clone the repository:

    git clone [https://github.com/Neekbillzz/escrow-invoice-ui.git](https://github.com/Neekbillzz/escrow-invoice-ui.git)
    cd escrow-invoice-ui

### 2.Install dependencies:

    npm install

### 3.Configure environment variables:

Create a .env file in the project root:

    VITE_API_URL=[https://escrow-invoice.onrender.com/api](https://escrow-invoice.onrender.com/api)

### 4.Start the development server:

    npm run dev

Open http://localhost:5173 in your browser.
