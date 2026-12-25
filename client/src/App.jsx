
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import "./App.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const SOCKET_URL = API_URL;

function Scorecard({ match, balls }) {
  const [innings, setInnings] = useState(match.innings);

  useEffect(() => {
    setInnings(match.innings);
  }, [match.innings]);

  const deliveries = balls.filter(
    (b) => b.cycle === match.cycle && b.innings === innings
  );

  const legal = deliveries.filter(
    (b) => !["WD", "NB"].includes(String(b.outcome))
  ).length;

  const runs = deliveries.reduce(
    (sum, b) => sum + (Number(b.runs) || 0), 0
  );

  const extras = deliveries.reduce(
    (sum, b) => sum + (Number(b.extra) || 0), 0
  );

  const wickets = deliveries.filter((b) => b.wicket).length;

  const count = (outcome) =>
    deliveries.filter(
      (b) => String(b.outcome) === String(outcome)
    ).length;

  const rate = legal ? (runs * 6 / legal).toFixed(2) : "0.00";

  const batting = innings === 1 ? match.teamA : match.teamB;
  const bowling = innings === 1 ? match.teamB : match.teamA;

  return (
    <section className="panel detailed-scorecard">
      <div className="panel-heading">
        <h2>Detailed Scorecard</h2>
        <span className="live-text">DEMO</span>
      </div>

      <div className="innings-tabs">
        {[1, 2].map((n) => (
          <button
            key={n}
            className={innings === n ? "selected" : ""}
            onClick={() => setInnings(n)}
          >
            Innings {n}
          </button>
        ))}
      </div>

      <p className="muted">
        Team delivery statistics • {batting} batting vs {bowling} bowling
      </p>

      <p className="scorecard-note">
        Calculated from loaded deliveries only. Individual player data
        is not available in this demo.
      </p>

      {deliveries.length === 0 ? (
        <p className="muted">
          No recorded deliveries for this innings yet.
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Batting summary</th>
                  <th>Runs</th>
                  <th>Legal balls</th>
                  <th>4s</th>
                  <th>6s</th>
                  <th>Wickets lost</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{batting}</td>
                  <td>{runs}</td>
                  <td>{legal}</td>
                  <td>{count(4)}</td>
                  <td>{count(6)}</td>
                  <td>{wickets}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Bowling summary</th>
                  <th>Overs</th>
                  <th>Runs conceded</th>
                  <th>Wickets</th>
                  <th>Economy</th>
                  <th>Extras</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{bowling}</td>
                  <td>{Math.floor(legal / 6)}.{legal % 6}</td>
                  <td>{runs}</td>
                  <td>{wickets}</td>
                  <td>{rate}</td>
                  <td>{extras}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="delivery-stats">
            {[
              ["Dots", count(0)],
              ["Singles", count(1)],
              ["Twos", count(2)],
              ["Threes", count(3)],
              ["Fours", count(4)],
              ["Sixes", count(6)],
              ["Wides", count("WD")],
              ["No balls", count("NB")],
            ].map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function App() {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [connected, setConnected] = useState(false);

  const [question, setQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // Authentication
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(
    () => localStorage.getItem("krikbuzz_token") || ""
  );
  const [authMode, setAuthMode] = useState("login");
  const [authOpen, setAuthOpen] = useState(false);
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");

  // Fan predictions
  const [selectedWinner, setSelectedWinner] = useState("");
  const [myPrediction, setMyPrediction] = useState(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionMessage, setPredictionMessage] = useState("");
  const [predictionError, setPredictionError] = useState("");

  // Leaderboard
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");

  const navigateTo = (sectionId) => {
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  // Verify login session
  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }

    let cancelled = false;

    const verifySession = async () => {
      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error("Session expired");
        }

        if (!cancelled) setUser(data.user);
      } catch {
        if (!cancelled) {
          localStorage.removeItem("krikbuzz_token");
          setToken("");
          setUser(null);
        }
      }
    };

    verifySession();

    return () => {
      cancelled = true;
    };
  }, [token]);

  // Socket connection
  useEffect(() => {
    const socket = io(SOCKET_URL);

    socket.on("connect", () => {
      setConnected(true);
      console.log("Connected to Krikbuzz server!");
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("match:update", (data) => {
      setMatch(data);
    });

    socket.on("balls:history", (history) => {
      setBalls(history);
    });

    socket.on("ball:new", (ball) => {
      setBalls((previousBalls) => {
        const updated = [
          ball,
          ...previousBalls.filter((item) => item.id !== ball.id),
        ];
        return updated.slice(0, 300);
      });
    });

    return () => socket.disconnect();
  }, []);

  // Signup and Login
  const handleAuth = async (event) => {
    event.preventDefault();

    if (authLoading) return;

    setAuthLoading(true);
    setAuthError("");
    setAuthMessage("");

    try {
      const endpoint = authMode === "signup" ? "signup" : "login";

      const body =
        authMode === "signup"
          ? {
              name: authName.trim(),
              email: authEmail.trim(),
              password: authPassword,
            }
          : {
              email: authEmail.trim(),
              password: authPassword,
            };

      const response = await fetch(
        `${API_URL}/api/auth/${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Authentication failed.");
      }

      localStorage.setItem("krikbuzz_token", data.token);
      setToken(data.token);
      setUser(data.user);

      setAuthPassword("");
      setAuthName("");
      setAuthEmail("");
      setAuthOpen(false);
      setAuthError("");
      setAuthMessage("");
    } catch (error) {
      setAuthError(error.message || "Something went wrong.");
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("krikbuzz_token");
    setToken("");
    setUser(null);
    setMyPrediction(null);
    setSelectedWinner("");
    setAuthOpen(false);
    setAuthMessage("You have logged out successfully.");
  };

  const openAuth = (mode) => {
    setAuthMode(mode);
    setAuthOpen(true);
    setAuthError("");
    setAuthMessage("");
  };

  // AI Insights
  const askAI = async (event) => {
    event.preventDefault();

    if (!question.trim() || aiLoading) return;

    setAiLoading(true);
    setAiError("");
    setAiAnswer("");

    try {
      const response = await fetch(`${API_URL}/api/insights/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: question.trim() }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to get AI insights.");
      }

      setAiAnswer(data.answer);
    } catch (error) {
      setAiError(error.message || "Something went wrong.");
    } finally {
      setAiLoading(false);
    }
  };

  // Fetch current user's prediction
  useEffect(() => {
    if (!token || !user || !match) {
      setMyPrediction(null);
      setSelectedWinner("");
      return;
    }

    let cancelled = false;

    const fetchMyPrediction = async () => {
      setPredictionLoading(true);
      setPredictionError("");
      setPredictionMessage("");

      try {
        const response = await fetch(
          `${API_URL}/api/predictions/my`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load prediction.");
        }

        if (!cancelled) {
          setMyPrediction(data.prediction || null);
          setSelectedWinner(data.prediction?.predictedWinner || "");
        }
      } catch (error) {
        if (!cancelled) {
          setPredictionError(error.message);
        }
      } finally {
        if (!cancelled) setPredictionLoading(false);
      }
    };

    fetchMyPrediction();

    return () => {
      cancelled = true;
    };
  }, [token, user, match?.cycle]);

  // Submit fan prediction
  const submitPrediction = async () => {
    if (!user || !token) {
      openAuth("login");
      return;
    }

    if (!selectedWinner || predictionLoading) return;

    setPredictionLoading(true);
    setPredictionError("");
    setPredictionMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/predictions/submit`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            predictedWinner: selectedWinner,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to submit prediction.");
      }

      setMyPrediction(data.prediction);
      setPredictionMessage("Your prediction has been submitted successfully!");
    } catch (error) {
      setPredictionError(error.message);
    } finally {
      setPredictionLoading(false);
    }
  };

  // Fetch leaderboard
  const fetchLeaderboard = async () => {
    setLeaderboardLoading(true);
    setLeaderboardError("");

    try {
      const response = await fetch(`${API_URL}/api/leaderboard`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load leaderboard.");
      }

      setLeaderboard(data.leaderboard || []);
    } catch (error) {
      setLeaderboardError(error.message);
    } finally {
      setLeaderboardLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();

    const interval = setInterval(() => {
      fetchLeaderboard();
    }, 15000);

    return () => clearInterval(interval);
  }, []);

  if (!match) {
    return (
      <div className="app">
        <h2 className="loading-message">
          Connecting to Krikbuzz Live...
        </h2>
      </div>
    );
  }

  const runRate = match.runRate ?? "0.00";
  const currentOver = match.overs ?? "0.0";
  const isSecondInnings = match.innings === 2;

  return (
    <div className="app">
      <nav className="navbar">
        <button
          className="logo logo-button"
          onClick={() => navigateTo("match-centre")}
        >
          KRIK<span>BUZZ</span>
        </button>

        <div className="nav-links">
          <a href="#match-centre" className="active">Live Matches</a>
          <a href="#predictions">Predictions</a>
          <a href="#leaderboard">Leaderboard</a>
        </div>

        <div className="auth-nav">
          {user ? (
            <>
              <span className="fan-welcome">Hi, {user.name}</span>
              <button className="profile" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <button
              className="profile"
              onClick={() => openAuth("login")}
            >
              Fan Login
            </button>
          )}
        </div>
      </nav>

      {authOpen && (
        <div className="auth-overlay">
          <section className="auth-card">
            <button
              className="auth-close"
              onClick={() => setAuthOpen(false)}
              aria-label="Close"
            >
              ×
            </button>

            <h2>
              {authMode === "signup" ? "Join Krikbuzz Live" : "Welcome Back!"}
            </h2>

            <p className="muted">
              {authMode === "signup"
                ? "Create your fan account and join the game."
                : "Login to your Krikbuzz fan account."}
            </p>

            <form onSubmit={handleAuth}>
              {authMode === "signup" && (
                <input
                  type="text"
                  placeholder="Your name"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  required
                  maxLength={60}
                />
              )}

              <input
                type="email"
                placeholder="Email address"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
              />

              <input
                type="password"
                placeholder="Password (minimum 6 characters)"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                required
                minLength={6}
              />

              {authError && (
                <p className="ai-error" role="alert">{authError}</p>
              )}

              <button
                className="primary-btn"
                type="submit"
                disabled={authLoading}
              >
                {authLoading
                  ? "Please wait..."
                  : authMode === "signup"
                    ? "Create Account"
                    : "Login"}
              </button>
            </form>

            <p className="auth-switch">
              {authMode === "signup"
                ? "Already have an account?"
                : "New to Krikbuzz?"}

              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === "signup" ? "login" : "signup");
                  setAuthError("");
                }}
              >
                {authMode === "signup" ? " Login" : " Sign Up"}
              </button>
            </p>
          </section>
        </div>
      )}

      <main className="container">
        <div className="page-heading">
          <div>
            <p className="eyebrow">YOUR LIVE CRICKET CENTRE</p>
            <h1>Match Centre</h1>
            <p className="muted">
              Every ball. Every moment. Every fan.
            </p>
          </div>

          <div className="live-label">
            <span className="live-dot"></span>
            {connected ? "LIVE CONNECTED" : "RECONNECTING"}
          </div>
        </div>

        <section className="score-card" id="match-centre">
          <div className="match-info">
            <span>INTERNATIONAL T20 • DEMO MATCH</span>
            <span className="live-text">
              ● {match.status.toUpperCase()}
            </span>
          </div>

          <div className="teams">
            <div className="team">
              <div className="team-icon">
                {match.battingTeam === "India" ? "🇮🇳" : "🇦🇺"}
              </div>
              <h2>{match.battingTeam}</h2>
              <p>Batting</p>
            </div>

            <div className="score">
              <h1>
                {match.runs}
                <span>/{match.wickets}</span>
              </h1>
              <p>{currentOver} Overs</p>
              <small>Run Rate: {runRate}</small>
            </div>

            <div className="team">
              <div className="team-icon">
                {match.bowlingTeam === "India" ? "🇮🇳" : "🇦🇺"}
              </div>
              <h2>{match.bowlingTeam}</h2>
              <p>Bowling</p>
            </div>
          </div>

          <div className="match-status">
            {match.status === "live"
              ? isSecondInnings
                ? match.requiredRuns === 0
                  ? "Target achieved!"
                  : `${match.battingTeam} needs ${match.requiredRuns} runs from ${match.ballsRemaining} balls`
                : "First innings in progress"
              : match.status === "innings-break"
                ? "Innings break"
                : "Match completed"}
          </div>

          <div className="match-stats">
            <div>
              <span>Target</span>
              <strong>{match.target ?? "—"}</strong>
            </div>
            <div>
              <span>Run Rate</span>
              <strong>{runRate}</strong>
            </div>
            <div>
              <span>Balls Remaining</span>
              <strong>{match.ballsRemaining}</strong>
            </div>
          </div>
        </section>

        <Scorecard match={match} balls={balls} />

        <div className="content-grid">
          <section className="panel commentary">
            <div className="panel-heading">
              <h2>Ball-by-ball Commentary</h2>
              <span className="live-text">LIVE</span>
            </div>

            {balls.length === 0 ? (
              <p className="muted">Waiting for the first delivery...</p>
            ) : (
              <div className="ball-list">
                {balls.map((ball) => (
                  <div key={ball.id}>
                    <b>{ball.over}</b>
                    <span className="ball">
                      {ball.wicket ? "W" : ball.outcome}
                    </span>
                    <p>{ball.commentary}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="side-panels">
            <section className="panel ai-panel">
              <h2>AI Match Insights ✨</h2>
              <p className="muted">
                Ask anything about the live match. Gemini AI will
                analyse the current score and recent deliveries.
              </p>

              <form onSubmit={askAI}>
                <input
                  type="text"
                  placeholder="Will India win this match?"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  maxLength={300}
                  disabled={aiLoading}
                />

                <button
                  className="primary-btn"
                  type="submit"
                  disabled={!question.trim() || aiLoading}
                >
                  {aiLoading ? "Analysing match..." : "Ask Krikbuzz AI ✨"}
                </button>
              </form>

              {aiLoading && (
                <p className="muted ai-loading">
                  Gemini is analysing the latest match situation...
                </p>
              )}

              {aiError && (
                <p className="ai-error" role="alert">{aiError}</p>
              )}

              {aiAnswer && (
                <div className="ai-answer">
                  <h3>AI Analysis</h3>
                  <p>{aiAnswer}</p>
                </div>
              )}
            </section>

            {/* Fan Predictions */}
            <section className="panel" id="predictions">
              <div className="panel-heading">
                <h2>🏆 Fan Predictions</h2>
                <span className="live-text">+10 POINTS</span>
              </div>

              <p className="muted">
                Predict the winner of India vs Australia.
                Get 10 points for a correct prediction.
              </p>

              {!user ? (
                <button
                  className="primary-btn"
                  onClick={() => openAuth("login")}
                >
                  Login to Make a Prediction
                </button>
              ) : (
                <>
                  <p>
                    Welcome, <strong>{user.name}</strong>!
                  </p>

                  {myPrediction ? (
                    <div className="prediction-status">
                      <p>Your submitted prediction:</p>
                      <h3>
                        {myPrediction.predictedWinner === "India"
                          ? "🇮🇳 India"
                          : "🇦🇺 Australia"}
                      </h3>
                      <p className="muted">
                        Your prediction is locked for this match cycle.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="prediction-buttons">
                        <button
                          type="button"
                          className={selectedWinner === "India" ? "selected" : ""}
                          onClick={() => setSelectedWinner("India")}
                          disabled={predictionLoading}
                        >
                          🇮🇳 India
                        </button>

                        <button
                          type="button"
                          className={selectedWinner === "Australia" ? "selected" : ""}
                          onClick={() => setSelectedWinner("Australia")}
                          disabled={predictionLoading}
                        >
                          🇦🇺 Australia
                        </button>
                      </div>

                      <button
                        className="primary-btn"
                        onClick={submitPrediction}
                        disabled={!selectedWinner || predictionLoading}
                      >
                        {predictionLoading
                          ? "Submitting..."
                          : "Submit Prediction"}
                      </button>
                    </>
                  )}
                </>
              )}

              {predictionMessage && (
                <p className="prediction-message" role="status">
                  {predictionMessage}
                </p>
              )}

              {predictionError && (
                <p className="ai-error" role="alert">
                  {predictionError}
                </p>
              )}

              <p className="muted">
                Match cycle: {match.cycle}
              </p>
            </section>

            {/* Leaderboard */}
            <section className="panel" id="leaderboard">
              <div className="panel-heading">
                <h2>🥇 Fan Leaderboard</h2>
                <button
                  type="button"
                  className="refresh-btn"
                  onClick={fetchLeaderboard}
                  disabled={leaderboardLoading}
                >
                  {leaderboardLoading ? "Loading..." : "↻ Refresh"}
                </button>
              </div>

              <p className="muted">
                Top fans ranked by their prediction points.
              </p>

              {leaderboardError && (
                <p className="ai-error" role="alert">
                  {leaderboardError}
                </p>
              )}

              {leaderboard.length === 0 && !leaderboardLoading ? (
                <p className="muted">
                  No leaderboard entries available yet.
                </p>
              ) : (
                <div className="leaderboard-list">
                  {leaderboard.map((fan) => (
                    <div
                      className="leaderboard-row"
                      key={fan.rank}
                    >
                      <span className="leaderboard-rank">
                        {fan.rank === 1
                          ? "🥇"
                          : fan.rank === 2
                            ? "🥈"
                            : fan.rank === 3
                              ? "🥉"
                              : `#${fan.rank}`}
                      </span>

                      <strong>{fan.name}</strong>

                      <span className="leaderboard-points">
                        {fan.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <p className="muted">
                Leaderboard refreshes automatically every 15 seconds.
              </p>
            </section>
          </div>
        </div>

        <footer>
          KRIKBUZZ LIVE • MADE FOR EVERY CRICKET FAN 🏏
        </footer>
      </main>
    </div>
  );
}

export default App;
