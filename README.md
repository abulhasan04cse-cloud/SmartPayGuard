# SmartPayGuard — Payment & Risk Verification Demo

A recruiter-friendly payment gateway simulation built with:
- Java 21 + Spring Boot 4.2.0
- React + Vite
- In-memory demo data (no MySQL)
- Postman-ready REST API

## Important safety scope
This is a **simulation**, not a real payment processor. It does not connect to banks, UPI, cards, or payment networks. Demo balances and transactions are held in backend memory and reset when the backend restarts. The demo OTP is returned by the API so it can be tested locally; this is deliberately NOT production OTP delivery. Never use real card details, real OTPs, or real customer funds.

## Project structure
```text
SmartPayGuard/
├── backend/
│   └── smartpayguard-api/
└── frontend/
    └── smartpayguard-ui/
```

## 1. Run backend
Requirements: JDK 21. Maven Wrapper is included; no global Maven installation required.

PowerShell:
```powershell
cd backend\smartpayguard-api
.\mvnw.cmd spring-boot:run
```
Backend: http://localhost:8080

If the wrapper cannot run on first use, ensure internet access so Maven can download dependencies.

## 2. Run frontend
Open a second PowerShell:
```powershell
cd frontend\smartpayguard-ui
npm install
npm run dev
```
Frontend: http://localhost:5173

The Vite dev server proxies `/api` requests to `http://localhost:8080`.

## Demo accounts
- `abul` — starting demo balance ₹25,000
- `sara` — starting demo balance ₹12,000
- `merchant01` — merchant account

No password authentication is implemented in this starter. The account selector is a demo identity selector, not secure authentication.

## Demo risk rules
A payment is challenged with OTP when:
- amount is ₹5,000 or more; OR
- the recipient is not in the sender's known-recipient list; OR
- the sender has made at least 3 payments in the last 60 seconds.

The backend generates a six-digit OTP. In this demo, it returns `demoOtp` in the response. The frontend displays it as a local simulation hint. In a real system, OTP must be delivered through a trusted provider and must never be returned in API responses or displayed to the client.

## REST endpoints
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/demo/accounts` | Demo accounts and balances |
| GET | `/api/dashboard?userId=abul` | Dashboard summary |
| GET | `/api/transactions?userId=abul` | Transaction history |
| POST | `/api/wallet/add` | Add simulated demo funds |
| POST | `/api/payments/transfer` | P2P transfer; may return OTP challenge |
| POST | `/api/payments/merchant` | Merchant payment; may return OTP challenge |
| POST | `/api/payments/{transactionId}/verify-otp` | Verify challenge and complete payment |

### Example P2P request
```json
{
  "senderId": "abul",
  "recipientId": "sara",
  "amount": 1200,
  "note": "Lunch"
}
```

### Example OTP verification request
```json
{
  "userId": "abul",
  "otp": "123456"
}
```
Use the `demoOtp` returned by the local demo API.

## Postman quick test
1. GET `http://localhost:8080/api/demo/accounts`
2. POST `http://localhost:8080/api/payments/transfer` with the JSON above.
3. If `otpRequired` is true, copy `demoOtp`.
4. POST `/api/payments/{transactionId}/verify-otp`.

## Deploying later
- Frontend can be deployed to Vercel.
- Spring Boot backend needs a separate Java-compatible hosting service.
- Configure the frontend `VITE_API_BASE_URL` to the deployed backend URL when deploying; update CORS settings in the backend to your exact Vercel domain.
- Do not deploy this in-memory demo as a real financial service.
