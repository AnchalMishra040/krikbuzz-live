

\# Krikbuzz Live 🏏



\*\*A real-time cricket match centre with AI-powered match insights.\*\*



\- \*\*Live Website:\*\* https://krikbuzz-live-beta-henna.vercel.app

\- \*\*Backend API:\*\* https://krikbuzz-backend-mbdm.onrender.com

\- \*\*GitHub:\*\* https://github.com/AnchalMishra040/krikbuzz-live



\## Overview



Krikbuzz Live is a full-stack web application that allows cricket fans to follow a simulated live match, receive ball-by-ball updates, explore match insights, predict match winners, and compete on a leaderboard.



It is built using React, Node.js, Express, MongoDB, and Socket.IO.



\## Features



\- \*\*Live Match Centre:\*\* Live score, innings, overs, run rate, target, and balls remaining.

\- \*\*Real-Time Updates:\*\* Match updates using Socket.IO.

\- \*\*Ball-by-Ball Commentary:\*\* Rule-based delivery commentary.

\- \*\*AI Match Insights:\*\* Gemini-powered match analysis with rule-based fallback.

\- \*\*User Authentication:\*\* Sign up and login using JWT and bcrypt.

\- \*\*Match Predictions:\*\* Logged-in users can predict the winning team.

\- \*\*Points System:\*\* Correct predictions earn 10 points.

\- \*\*Leaderboard:\*\* Displays users ranked by points.

\- \*\*MongoDB Persistence:\*\* Stores users, match data, ball history, predictions, and results.



\## Technology Stack



\*\*Frontend\*\*

\- React

\- Vite

\- JavaScript

\- CSS

\- Axios

\- Socket.IO Client



\*\*Backend\*\*

\- Node.js

\- Express.js

\- Socket.IO

\- MongoDB

\- Mongoose

\- JWT

\- bcryptjs

\- Google Gemini API

## Application Screenshots

### 1. Live Match Centre
![Krikbuzz Live Match Centre](screenshots/live-match.png)

### 2. Ball-by-Ball Commentary and AI Match Insights
![Commentary and AI Insights](screenshots/commentary-ai.png)

### 3. Fan Predictions and Leaderboard
![Fan Predictions and Leaderboard](screenshots/predictions-leaderboard.png)

\## Project Structure



```text

krikbuzz-live/

├── client/

│   ├── public/

│   └── src/

│       ├── assets/

│       ├── App.jsx

│       ├── App.css

│       ├── index.css

│       └── main.jsx

├── server/

│   ├── config/

│   ├── controllers/

│   ├── middleware/

│   ├── models/

│   ├── routes/

│   ├── services/

│   └── server.js

├── .gitignore

├── README.md

└── ARCHITECTURE.md

```



\## Local Setup



\### Prerequisites



\- Node.js and npm

\- MongoDB Atlas account or local MongoDB

\- Gemini API key (optional)



\### 1. Clone the Repository



```bash

git clone https://github.com/AnchalMishra040/krikbuzz-live.git

cd krikbuzz-live

```



\### 2. Backend Setup



```bash

cd server

npm install

```



Create a `.env` file inside the server folder using `server/.env.example` as a reference.



Configure these variables:



```env

PORT=5000

MONGODB\_URI=your\_mongodb\_connection\_string

JWT\_SECRET=your\_secure\_jwt\_secret

GEMINI\_API\_KEY=your\_gemini\_api\_key

GEMINI\_MODEL=your\_gemini\_model

```



Gemini variables are optional. Without a working Gemini API, fallback insights are used.



Start the backend:



```bash

npm run dev

```



\### 3. Frontend Setup



Open a second terminal:



```bash

cd client

npm install

```



Create `.env.local` inside the client folder using `client/.env.example` as a reference.



Configure:



```env

VITE\_API\_URL=http://localhost:5000

```



Start the frontend:



```bash

npm run dev

```



Open the local URL provided by Vite, usually:



`http://localhost:5173`



\## Reviewer Login



There is no pre-created demo account. Reviewers can create their own account using the Sign Up page and then log in.



\## API Endpoints



| Method | Endpoint | Description |

|---|---|---|

| GET | `/api/health` | Backend health check |

| GET | `/api/matches/demo` | Current match details |

| GET | `/api/matches/demo/balls` | Ball history |

| POST | `/api/auth/signup` | Register a user |

| POST | `/api/auth/login` | User login |

| GET | `/api/auth/me` | Get authenticated user |

| POST | `/api/insights/ask` | Ask match-related questions |

| POST | `/api/predictions/submit` | Submit a prediction |

| GET | `/api/predictions/my` | Get user's predictions |

| GET | `/api/leaderboard` | View leaderboard |



Protected endpoints require JWT authentication.



\## AI Usage



The Gemini API is used to generate match insights when the API key and quota are available. If Gemini is unavailable, the application uses rule-based fallback insights.



Ball-by-ball commentary is generated using rule-based logic.



ChatGPT was used as a development assistant for planning, concept explanations, debugging, and documentation. The implementation was reviewed and tested during development.



\## Feature Status



| Feature | Status |

|---|---|

| Live match score and Socket.IO updates | Implemented |

| Ball history and commentary | Implemented |

| MongoDB persistence | Implemented |

| Sign up and login | Implemented |

| Match predictions | Implemented |

| Prediction points and leaderboard | Implemented |

| Gemini insights with fallback | Implemented |

| Frontend and backend deployment | Deployed |



\## Important Notes



\- India vs Australia is a simulated demo match.

\- The application is not connected to an official live cricket data provider.

\- Gemini insights depend on API availability and quota.

\- Never commit `.env`, `.env.local`, API keys, database credentials, or JWT secrets.



\## License



Created for the AccioJob India AI Open Full Stack Developer Build.
