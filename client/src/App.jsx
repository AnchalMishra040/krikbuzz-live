import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import "./App.css";

const SOCKET_URL = "http://localhost:5000";


function Scorecard({ match, balls }) {
  const [innings, setInnings] = useState(match.innings);
  const deliveries = balls.filter(b => b.cycle === match.cycle && b.innings === innings);
  const legal = deliveries.filter(b => !["WD", "NB"].includes(b.outcome)).length;
  const runs = deliveries.reduce((sum, b) => sum + (Number(b.runs) || 0), 0);
  const extras = deliveries.reduce((sum, b) => sum + (Number(b.extra) || 0), 0);
  const wickets = deliveries.filter(b => b.wicket).length;
  const count = outcome => deliveries.filter(b => String(b.outcome) === String(outcome)).length;
  const rate = legal ? (runs * 6 / legal).toFixed(2) : "0.00";
  const batting = innings === 1 ? match.teamA : match.teamB;
  const bowling = innings === 1 ? match.teamB : match.teamA;
  return (
    <section className="panel detailed-scorecard">
      <div className="panel-heading"><h2>Detailed Scorecard</h2><span className="live-text">DEMO</span></div>
      <div className="innings-tabs">
        {[1, 2].map(n => <button key={n} className={innings === n ? "selected" : ""} onClick={() => setInnings(n)}>Innings {n}</button>)}
      </div>
      <p className="muted">Team delivery statistics • {batting} batting vs {bowling} bowling</p>
      <p className="scorecard-note">Calculated from loaded deliveries only. Individual player data is not available in this demo.</p>
      {deliveries.length === 0 ? <p className="muted">No recorded deliveries for this innings yet.</p> : (
        <>
          <div className="table-wrap"><table><thead><tr><th>Batting summary</th><th>Runs</th><th>Legal balls</th><th>4s</th><th>6s</th><th>Wickets lost</th></tr></thead>
          <tbody><tr><td>{batting}</td><td>{runs}</td><td>{legal}</td><td>{count(4)}</td><td>{count(6)}</td><td>{wickets}</td></tr></tbody></table></div>
          <div className="table-wrap"><table><thead><tr><th>Bowling summary</th><th>Overs</th><th>Runs conceded</th><th>Wickets</th><th>Economy</th><th>Extras</th></tr></thead>
          <tbody><tr><td>{bowling}</td><td>{Math.floor(legal/6)}.{legal%6}</td><td>{runs}</td><td>{wickets}</td><td>{rate}</td><td>{extras}</td></tr></tbody></table></div>
          <div className="delivery-stats">{[["Dots",count(0)],["Singles",count(1)-count("WD")-count("NB")],["Twos",count(2)],["Threes",count(3)],["Fours",count(4)],["Sixes",count(6)],["Wides",count("WD")],["No balls",count("NB")]].map(([label,value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
        </>
      )}
    </section>
  );
}

function App() {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = io(SOCKET_URL);

    socket.on("connect", () => {
      setConnected(true);
      console.log("Connected to Krikbuzz server!");
    });

    socket.on("disconnect", () => {
      setConnected(false);
      console.log("Disconnected from server");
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

    return () => {
      socket.disconnect();
    };
  }, []);

  if (!match) {
    return (
      <div className="app">
        <h2 style={{ textAlign: "center", padding: "100px" }}>
          Connecting to Krikbuzz Live...
        </h2>
      </div>
    );
  }

  const runRate =
    match.runRate ?? "0.00";

  const currentOver = match.overs ?? "0.0";

  const isSecondInnings = match.innings === 2;

  return (
    <div className="app">
      <nav className="navbar">
        <h2 className="logo">
          KRIK<span>BUZZ</span>
        </h2>

        <div className="nav-links">
          <span className="active">Live Matches</span>
          <span>Predictions</span>
          <span>Leaderboard</span>
        </div>

        <button className="profile">Fan Login</button>
      </nav>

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

        <section className="score-card">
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
              <p className="muted">
                Waiting for the first delivery...
              </p>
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
            <section className="panel">
              <h2>AI Match Insights ✨</h2>

              <p className="muted">
                Ask questions about the match and get AI-powered answers.
              </p>

              <input
                placeholder="Will India win this match?"
                disabled
              />

              <button className="primary-btn" disabled>
                Coming Soon
              </button>
            </section>

            <section className="panel">
              <h2>🏆 Fan Predictions</h2>

              <p className="muted">
                Match predictions will be available soon.
              </p>

              <div className="prediction-buttons">
                <button disabled>🇮🇳 India</button>
                <button disabled>🇦🇺 Australia</button>
              </div>
            </section>

            <section className="panel">
              <h2>🥇 Leaderboard</h2>

              <p className="muted">
                The fan leaderboard will appear here.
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
