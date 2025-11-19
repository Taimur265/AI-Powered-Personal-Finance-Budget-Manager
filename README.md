# PakFinance - AI-Powered Personal Finance & Budget Manager

A comprehensive personal finance platform designed specifically for the Pakistani market, featuring AI-powered insights, intelligent budgeting, and culturally relevant financial advice.

## Features

### Smart Expense Tracker
- **Manual Entry**: Add expenses with category suggestions
- **SMS Parsing**: Automatically parse bank SMS notifications (HBL, UBL, MCB, Meezan, etc.)
- **Receipt Scanning**: Upload and extract data from receipts
- **AI Categorization**: Smart merchant recognition with learning from user corrections

### Intelligent Budget Creator
- **AI-Generated Budgets**: Uses 50/30/20 rule adapted for Pakistan
- **Historical Analysis**: Analyzes past 3 months of spending
- **Cultural Considerations**: Includes Eid, Ramadan, and social obligation budgeting
- **Real-time Tracking**: Track budget vs actuals with alerts

### Financial Goals Tracker
- **Multiple Goal Types**: Emergency fund, savings, debt payoff, investments
- **Progress Tracking**: Visual progress with milestone celebrations
- **AI Projections**: Calculate completion dates and suggest optimizations
- **Gamification**: Achievements and motivational nudges

### AI Financial Insights
- **Spending Analysis**: Identify trends and anomalies
- **Savings Opportunities**: Subscription audits, bill optimization
- **Financial Health Score**: 0-100 score with improvement suggestions
- **Pakistani Context**: Inflation alerts, PKR depreciation warnings

### Bill & Payment Manager
- **Recurring Bills**: Track all monthly bills
- **Payment Reminders**: Get notified before due dates
- **Late Fee Prevention**: Alerts for potential late payments
- **Payment History**: Track on-time payment rate

### Reports & Analytics
- **Monthly Reports**: Comprehensive financial summaries
- **Zakat Calculator**: Estimate annual Zakat obligation
- **Net Worth Tracking**: Assets vs liabilities
- **Tax Preparation**: Income and deduction summaries

## Tech Stack

### Backend
- **Node.js** with Express.js
- **PostgreSQL** database
- **Prisma** ORM
- **JWT** authentication

### Frontend
- **React** 18
- **Tailwind CSS** for styling
- **React Router** for navigation
- **Chart.js** for visualizations
- **React Toastify** for notifications

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/AI-Powered-Personal-Finance-Budget-Manager.git
   cd AI-Powered-Personal-Finance-Budget-Manager
   ```

2. **Install dependencies**
   ```bash
   npm install
   cd client && npm install && cd ..
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your database credentials and API keys.

4. **Set up the database**
   ```bash
   npm run db:generate
   npm run db:migrate
   ```

5. **Run the application**
   ```bash
   # Development mode (runs both server and client)
   npm run dev

   # Or run separately
   npm run server  # Backend on port 5000
   npm run client  # Frontend on port 3000
   ```

6. **Access the application**
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/me` - Update profile

### Transactions
- `GET /api/transactions` - List transactions
- `POST /api/transactions` - Create transaction
- `POST /api/transactions/parse-sms` - Parse bank SMS
- `GET /api/transactions/summary/by-category` - Spending summary

### Budgets
- `POST /api/budgets/generate` - AI budget generation
- `POST /api/budgets` - Create/update budget
- `GET /api/budgets/:year/:month` - Get monthly budget

### Goals
- `GET /api/goals` - List goals
- `POST /api/goals` - Create goal
- `POST /api/goals/:id/contribute` - Add contribution
- `GET /api/goals/:id/projections` - Get projections

### Bills
- `GET /api/bills` - List bills
- `POST /api/bills` - Create bill
- `POST /api/bills/:id/pay` - Mark as paid

### Insights
- `GET /api/insights` - List insights
- `GET /api/insights/spending` - Generate spending insights
- `GET /api/insights/score` - Financial health score

### Reports
- `POST /api/reports/monthly` - Generate monthly report
- `GET /api/reports/zakat` - Zakat calculation

## Pakistani Localization

### Supported Banks (SMS Parsing)
- HBL (Habib Bank Limited)
- UBL (United Bank Limited)
- MCB (Muslim Commercial Bank)
- Meezan Bank
- Allied Bank
- Faysal Bank
- JazzCash
- EasyPaisa

### Expense Categories
- Standard categories plus Pakistan-specific:
  - Religious (Zakat, Charity, Eid expenses, Qurbani)
  - Family (includes joint family expenses)
  - Gifts & Donations

### Currency
- PKR formatting with Pakistani number system (1,00,000)
- Support for inflation tracking

### Cultural Features
- Ramadan expense planning
- Eid budgeting
- Wedding season alerts
- Zakat calculator
- Hajj/Umrah savings goals

## Environment Variables

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/finance_db"

# JWT
JWT_SECRET="your-secret-key"
JWT_EXPIRES_IN="7d"

# OpenAI (for AI features)
OPENAI_API_KEY="your-openai-key"

# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000
```

## Project Structure

```
├── server/
│   ├── index.js           # Express app entry
│   ├── prisma/
│   │   └── schema.prisma  # Database schema
│   ├── routes/            # API routes
│   ├── middleware/        # Auth middleware
│   ├── services/          # Business logic
│   └── utils/             # Helper functions
├── client/
│   ├── public/
│   └── src/
│       ├── components/    # Shared components
│       ├── pages/         # Page components
│       ├── context/       # React context
│       ├── services/      # API services
│       └── utils/         # Helper functions
└── uploads/               # Receipt uploads
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

Made with love for Pakistan
