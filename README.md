
# ☁️ CloudOps – Incident Management System

CloudOps is a full-stack incident management application designed to help DevOps teams monitor, track, investigate, and resolve infrastructure and service incidents through a centralized dashboard.

Developed as part of the Frigga Cloud Software Developer Internship Technical Assessment.

## 🚀 Features

- Interactive incident management dashboard
- Create, view, edit, and delete incidents
- Real-time dashboard count updates after incident operations
- Incident severity classification: Low, Medium, High, Critical
- Incident status tracking: Open, Investigating, Resolved
- Timestamped incident timeline updates
- Search incidents by title, description, and affected service
- Filter incidents by severity and status
- Responsive dark-themed user interface
- Persistent cloud database storage using MongoDB Atlas

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, Vite |
| Styling | CSS, Lucide React |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| API Communication | Axios, REST API |
| Version Control | Git and GitHub |
| AI Development Tool | CodeZero AI IDE |

## 🏗️ System Architecture

```text
User
  |
  v
React Frontend (Port 5173)
  |
  | REST API / Axios
  v
Express Backend (Port 5001)
  |
  | Mongoose ODM
  v
MongoDB Atlas
```

The frontend communicates with the Express backend through REST APIs. The backend processes incident management requests and stores incident records in MongoDB Atlas.

## 📂 Project Structure

```text
CloudOps/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── models/
│   │   └── Incident.js
│   ├── routes/
│   │   └── incidentRoutes.js
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### Prerequisites

- Node.js 20.19.0 or later
- npm
- Git
- MongoDB Atlas account

### 1. Clone the Repository

```bash
git clone https://github.com/Laksitha04/CloudOps.git
cd CloudOps
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory:

```env
MONGO_URI=your_mongodb_connection_string
PORT=5001
CORS_ORIGIN=http://localhost:5173
```

Replace the placeholder with your own MongoDB Atlas connection string.

Start the backend:

```bash
node server.js
```

Backend URL:

http://localhost:5001

### Running Backend Automated Tests

The backend has an automated API test suite built on Node's built-in test runner (`node:test`) and Supertest. From the `backend/` directory:

```bash
cd backend
npm install   # once, to install the supertest dev dependency
npm test
```

The suite covers incident creation and retrieval (including search/filters), editing and deletion, invalid incident IDs, missing required fields, invalid severity/status values, timeline update validation, API error responses, and the rate limiter's HTTP 429 behaviour.

How it stays safe:

- Mongoose model operations are mocked with an in-memory fake (`backend/tests/helpers/fakeIncidentModel.js`) that still runs the real schema validation, so error responses match production.
- No database is contacted: tests need no credentials, never load `backend/.env`, and never reach MongoDB Atlas, regardless of the directory they are started from. A guard test asserts the Mongoose connection is never opened. Fixtures are synthetic only.
- The production rate limit (100 requests/minute/IP) is unchanged. Only the test process disables it via an explicit option; a separate test pins the production defaults and proves excess requests return 429.

### 3. Frontend Setup

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

http://localhost:5173

## 🔗 REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | / | API health check |
| GET | /api/incidents | Retrieve all incidents |
| POST | /api/incidents | Create an incident |
| PUT | /api/incidents/:id | Update an incident |
| DELETE | /api/incidents/:id | Delete an incident |
| POST | /api/incidents/:id/timeline | Add a timeline update |

## 🔐 Security and Reliability

- Restricted CORS origin configuration
- API rate limiting of 100 requests per minute per IP
- Centralized error handling
- JSON responses for unknown routes
- Environment variable protection using dotenv
- MongoDB connection failure handling
- Graceful HTTP server and database shutdown
- Sensitive environment files excluded from Git
- Internal server error messages masked from clients

## 🤖 CodeZero AI IDE Integration

CodeZero was used to review and improve the backend implementation.

### Activity 1: Backend Security Review and Improvement

CodeZero reviewed the backend server configuration and identified opportunities to improve security, reliability, and error handling.

The AI-assisted workflow included:

1. Reviewing the existing backend implementation.
2. Identifying security and error-handling concerns.
3. Generating an implementation plan.
4. Reviewing and approving the proposed plan.
5. Installing express-rate-limit.
6. Implementing backend improvements.
7. Independently reviewing the generated code.
8. Manually refining the implementation.
9. Verifying application functionality and security behavior.

Manual refinements included improved startup error handling, safer error responses, incident-specific rate limiting, and graceful shutdown error handling.

The backend dependency audit was also reviewed manually. Vulnerable dependencies were updated, resulting in zero reported vulnerabilities at the time of testing.

### Activity 2: Backend API Input Validation

CodeZero was used to improve incident model validation and API reliability.

#### AI-generated improvements

- Required field validation
- Severity and status validation
- Invalid MongoDB ObjectId handling
- Empty title and timeline note rejection
- Restricted editable fields
- Safe search parameter handling
- Centralized error handling

#### Independent review and manual refinements

The generated code was independently reviewed and manually improved to handle:

- Missing request bodies
- Invalid search parameter types
- Missing timeline request bodies

#### Verification

All planned validation checks produced the expected responses. Frontend regression testing confirmed that incident creation, editing, deletion, timeline updates, search, and filtering continued to work.

#### CodeZero Evidence

![Validation Implementation](screenshots/codezero-validation-completed.png)

#### Independent Testing Evidence

![API Validation Testing](screenshots/api-validation-test.png)

### Activity 3 – Frontend UX and Accessibility Improvements

Used CodeZero AI to improve the frontend user experience,
responsiveness, error handling and accessibility.

**Improvements:**
- Fixed mobile responsive styling.
- Added loading and refreshing indicators.
- Added recoverable error messages with a Retry button.
- Added duplicate submission guards.
- Disabled form controls during API requests.
- Improved form validation and accessibility attributes.
- Added modal keyboard navigation and focus management.

**Independent Verification:**
- Reviewed generated React code.
- Production build passed.
- ESLint passed.
- Tested incident creation and editing.
- Tested backend failure and Retry recovery.
- Verified mobile responsiveness at 375px.
- Tested Escape key functionality.
- Completed basic duplicate submission testing.

**Evidence:**

![CodeZero Approved Plan](screenshots/codezero-frontend-approved.png)

![CodeZero Completed Tasks](screenshots/codezero-frontend-completed.png)

**Limitations:**
Full screen-reader testing and network-level duplicate
request verification were not performed.

### Activity 4 – Automated Backend API Testing

Used CodeZero AI to implement automated backend API
testing using Node.js test runner and Supertest.

**Improvements:**
- Separated the Express application from server startup.
- Implemented mocked Mongoose database operations.
- Added 39 automated tests across 8 test suites.
- Verified CRUD operations and input validation.
- Tested API error handling and rate limiting.
- Preserved production security configurations.

**Independent Verification:**
- Total tests: 39
- Passed: 39
- Failed: 0
- Success rate: 100%
- Reviewed generated backend code.
- Fixed the rate limiter deprecation warning.
- Verified MongoDB Atlas connectivity.
- Completed manual frontend regression testing.

**Evidence:**

![CodeZero Testing Plan](screenshots/codezero-testing-approved.png)

**Limitations:**
Automated tests use mocked database operations rather
than a live database. Live database functionality was
verified separately through manual regression testing.

## 🧪 Testing and Verification

| Test Case | Result |
|---|---|
| Backend startup | Passed |
| MongoDB Atlas connection | Passed |
| Frontend dashboard loading | Passed |
| Create incident | Passed |
| Retrieve incidents | Passed |
| Edit incident | Passed |
| Delete incident | Passed |
| Add timeline update | Passed |
| Search functionality | Passed |
| Severity filtering | Passed |
| Status filtering | Passed |
| JSON 404 response | Passed |
| CORS origin verification | Passed |
| API rate limiting | Passed |
| Backend npm audit | 0 reported vulnerabilities |

### Rate Limiting Verification

A total of 105 GET requests were sent to the incident API.

- 100 requests returned HTTP 200.
- 5 requests returned HTTP 429.

This confirmed that the configured API rate limiter was functioning correctly.

## 📸 Application Screenshots


## 📸 Application Screenshots

### Incident Management Dashboard
![Dashboard](screenshots/dashboard.png)

### Create New Incident
![Create Incident](screenshots/create-incident.png)

### After Creating an Incident
![Incident Created](screenshots/create_after.png)

### Incident Timeline
![Incident Timeline](screenshots/incident-timeline.png)

### Search and Filters
![Search and Filters](screenshots/filters.png)

## 🤖 CodeZero AI Workflow Evidence

### Backend Security Improvement – Plan Approval
![CodeZero Approval](screenshots/codezero-approved.png)

### Backend Security Improvement – Plan Execution
![CodeZero Execution](screenshots/codezero-execution.png)


## 🎥 Demo

Demo recording will be added here.

## 📌 Current Limitations

- Authentication and role-based access control are not implemented.
- The application is intended as a technical assessment prototype.
- Incident monitoring and creation are manual.
- Production deployment and external monitoring integrations are not configured.

## 🔮 Future Enhancements

- User authentication and authorization
- Role-based access control
- Automated incident detection
- Email and Slack notifications
- Incident analytics and reporting
- Cloud deployment
- Real-time monitoring integrations

## 👩‍💻 Developer

**Laksitha S**

GitHub: https://github.com/Laksitha04

## 📄 Project Purpose

This project demonstrates full-stack development, REST API design, database integration, incident management workflows, security improvements, AI-assisted development, and independent software testing.
