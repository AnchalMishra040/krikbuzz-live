

\# Krikbuzz Live - System Architecture



\## 1. Architecture Overview



Krikbuzz Live follows a client-server architecture.



\- \*\*Frontend:\*\* React application built with Vite.

\- \*\*Backend:\*\* Node.js and Express REST API.

\- \*\*Database:\*\* MongoDB with Mongoose.

\- \*\*Real-time Communication:\*\* Socket.IO.

\- \*\*Authentication:\*\* JWT-based authentication with bcrypt password hashing.

\- \*\*AI Integration:\*\* Google Gemini API for match insights, with rule-based fallback.



\## 2. System Architecture Diagram



```mermaid

flowchart TD

&#x20;   A\[User / Browser] --> B\[React Frontend]

&#x20;   B -->|REST API - Axios| C\[Express Backend]

&#x20;   B <-->|Socket.IO| C

&#x20;   C --> D\[Authentication Middleware]

&#x20;   C --> E\[Controllers]

&#x20;   E --> F\[MongoDB Database]

&#x20;   E --> G\[Gemini API]

&#x20;   G -->|AI Insights| E

&#x20;   G -.->|If unavailable| H\[Rule-Based Fallback]

&#x20;   H --> E

&#x20;   C --> I\[Match Simulator]

&#x20;   I --> F

&#x20;   I -->|Live Match Events| C

&#x20;   C -->|Socket.IO Broadcast| B

```



\## 3. Application Workflow



\### A. Live Match Updates



1\. The backend match simulator generates ball-by-ball match events.

2\. Match scores and ball information are saved in MongoDB.

3\. Socket.IO broadcasts updated match information to connected clients.

4\. The React frontend listens for these events and updates the interface in real time.



\### B. User Authentication



1\. A user registers through the Sign Up page.

2\. The backend validates the registration data.

3\. Passwords are hashed using bcryptjs.

4\. Login credentials are verified by the backend.

5\. A JWT token is generated after successful authentication.

6\. Protected routes use authentication middleware to verify the token.



\### C. Match Predictions and Leaderboard



1\. An authenticated user submits a prediction for the winning team.

2\. The prediction is stored in MongoDB with the user, match, and cycle information.

3\. When a match cycle finishes, the result is stored.

4\. Correct predictions receive 10 points.

5\. A points-awarded flag prevents the same prediction from receiving points again.

6\. The leaderboard displays users according to their points.



\### D. AI Match Insights



1\. The user submits a match-related question.

2\. The backend retrieves current match information and recent ball history.

3\. The Gemini API is used to generate an answer when available.

4\. If the AI service fails or its quota is exhausted, rule-based fallback insights are returned.



\## 4. Database Design



MongoDB stores application data through the following Mongoose models.



| Model | Purpose |

|---|---|

| User | Stores user details, hashed password, role, and points |

| Match | Stores current match state, score, innings, target, and cycle |

| Ball | Stores ball-by-ball events and commentary |

| Prediction | Stores user predictions and points-awarded status |

| MatchResult | Stores completed match results |



\### Relationships



\- A user can create multiple predictions.

\- Each prediction references a user.

\- Predictions are associated with a match and match cycle.

\- Ball records are associated with a match and cycle.

\- Match results are stored separately from the current match state.



\### Important Constraints



\- User email addresses are unique.

\- A user can submit only one prediction per match and cycle.

\- Match results are unique per match and cycle.

\- Prediction points are awarded only once.



\## 5. Backend API Structure



The backend is organized into separate modules:



\- `config/` - MongoDB connection configuration.

\- `controllers/` - Request handling and application logic.

\- `middleware/` - JWT authentication.

\- `models/` - Mongoose database schemas.

\- `routes/` - REST API route definitions.

\- `services/` - Match simulation and commentary logic.

\- `server.js` - Express server and Socket.IO initialization.



Main API route groups:



\- `/api/auth`

\- `/api/insights`

\- `/api/predictions`

\- `/api/leaderboard`



Match endpoints:



\- `/api/matches/demo`

\- `/api/matches/demo/balls`



\## 6. Technology Decisions and Trade-offs



\### Socket.IO



Socket.IO was selected to deliver live match updates without requiring continuous page refreshes.



\### MongoDB



MongoDB provides flexible document storage for match events, predictions, users, and results.



\### JWT Authentication



JWT allows protected API requests to verify authenticated users.



\### Simulated Match Data



A backend simulator generates match events so the application can demonstrate live match functionality without depending on an external cricket data provider.



\### AI Fallback



Rule-based fallback insights keep the insights feature usable when the Gemini API is unavailable or its quota is exhausted.



\## 7. Deployment



\- \*\*Frontend:\*\* Vercel

\- \*\*Backend:\*\* Render

\- \*\*Database:\*\* MongoDB Atlas

\- \*\*AI Service:\*\* Google Gemini API



The frontend communicates with the deployed backend through the `VITE\_API\_URL` environment variable.



\## 8. Future Improvements



\- Integration with an official live cricket data provider.

\- More detailed player statistics and scorecards.

\- Improved prediction analytics.

\- Automated backend and frontend tests.

\- Enhanced AI-generated match summaries.



\---



\*\*Project:\*\* Krikbuzz Live

\*\*Built for:\*\* AccioJob India AI Open - Full Stack Developer Build
