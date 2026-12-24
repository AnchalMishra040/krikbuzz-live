const Ball = require("../models/Ball");
const Match = require("../models/Match");

const BALL_INTERVAL = 3000;

let timer = null;
let processing = false;
let deliveryNumber = 0;

let match = {
  id: "demo",
  teamA: "India",
  teamB: "Australia",
  battingTeam: "India",
  bowlingTeam: "Australia",
  innings: 1,
  runs: 156,
  wickets: 4,
  legalBalls: 110,
  totalOvers: 20,
  target: null,
  status: "live",
  cycle: 1,
};

let ballHistory = [];

function getOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function getMatchState() {
  return {
    ...match,
    overs: getOvers(match.legalBalls),
    runRate:
      match.legalBalls === 0
        ? "0.00"
        : ((match.runs / match.legalBalls) * 6).toFixed(2),
    requiredRuns:
      match.innings === 2
        ? Math.max(0, match.target - match.runs)
        : null,
    ballsRemaining:
      match.totalOvers * 6 - match.legalBalls,
  };
}

function getCommentary(outcome, runs) {
  if (outcome === "W")
    return "WICKET! What a breakthrough!";
  if (outcome === "WD")
    return "Wide ball! One extra run.";
  if (outcome === "NB")
    return "No ball! An extra run.";
  if (runs === 6)
    return "SIX! What a massive hit!";
  if (runs === 4)
    return "FOUR! Beautifully timed boundary!";
  if (runs === 0)
    return "Dot ball! Excellent bowling.";
  if (runs === 1)
    return "Single taken. Good running.";
  if (runs === 2)
    return "Two runs added to the total.";

  return `${runs} runs scored.`;
}

async function saveMatch() {
  await Match.findOneAndUpdate(
    { matchId: match.id },
    {
      matchId: match.id,
      battingTeam: match.battingTeam,
      bowlingTeam: match.bowlingTeam,
      runs: match.runs,
      wickets: match.wickets,
      legalBalls: match.legalBalls,
      innings: match.innings,
      target: match.target,
      status: match.status,
      cycle: match.cycle
    },
    {
      upsert: true,
      returnDocument: "after"
    }
  );
}

async function loadMatch() {
  const savedMatch = await Match.findOne({
    matchId: match.id,
  }).lean();

  if (!savedMatch) {
    await saveMatch();
    return;
  }

  match = {
    ...match,
    ...savedMatch,
    id: savedMatch.matchId,
  };

  console.log("Match score loaded from MongoDB!");
}

async function loadHistory() {
  ballHistory = await Ball.find({
    matchId: "demo",
  })
    .sort({ timestamp: -1 })
    .limit(100)
    .lean();
}

async function simulateBall(io) {
  if (processing || match.status !== "live") return;

  processing = true;

  const previousMatch = { ...match };

  try {
    const outcomes = [
      0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 6, "W", "WD", "NB",
    ];

    const outcome =
      outcomes[Math.floor(Math.random() * outcomes.length)];

    let runs = 0;
    let extra = 0;
    let legal = true;

    if (outcome === "W") {
      match.wickets += 1;
    } else if (outcome === "WD" || outcome === "NB") {
      runs = 1;
      extra = 1;
      legal = false;
    } else {
      runs = outcome;
    }

    match.runs += runs;

    if (legal) {
      match.legalBalls += 1;
    }

    deliveryNumber += 1;

    const ball = {
      id: `${Date.now()}-${deliveryNumber}`,
      matchId: "demo",
      cycle: match.cycle,
      innings: match.innings,
      over: getOvers(match.legalBalls),
      runs,
      extra,
      wicket: outcome === "W",
      outcome: String(outcome),
      commentary: getCommentary(outcome, runs),
      timestamp: new Date(),
    };

    // Save the ball to MongoDB first
    await Ball.create(ball);

    // Only update fans after successful database save
    ballHistory.unshift(ball);

    if (ballHistory.length > 100) {
      ballHistory.pop();
    }

    io.to("demo").emit("ball:new", ball);
    io.to("demo").emit("match:update", getMatchState());

    console.log(
      `Saved ball ${ball.over} | Runs: ${runs} | Score: ${match.runs}/${match.wickets}`
    );

    const inningsOver =
      match.legalBalls >= match.totalOvers * 6 ||
      match.wickets >= 10;

    const chaseComplete =
      match.innings === 2 && match.runs >= match.target;

    if (inningsOver || chaseComplete) {
      finishInnings(io);
    }
  } catch (error) {
    match = previousMatch;
    console.error("Ball save failed:", error.message);
  } finally {
    processing = false;
  }
}

function finishInnings(io) {
  if (match.innings === 1) {
    const firstInningsScore = match.runs;

    match.status = "innings-break";
    io.to("demo").emit("match:update", getMatchState());

    setTimeout(() => {
      match.innings = 2;
      match.battingTeam = match.teamB;
      match.bowlingTeam = match.teamA;
      match.runs = 0;
      match.wickets = 0;
      match.legalBalls = 0;
      match.target = firstInningsScore + 1;
      match.status = "live";

      io.to("demo").emit("match:update", getMatchState());
    }, 5000);
  } else {
    match.status = "completed";
    io.to("demo").emit("match:update", getMatchState());

    setTimeout(() => {
      match.cycle += 1;
      match.innings = 1;
      match.battingTeam = match.teamA;
      match.bowlingTeam = match.teamB;
      match.runs = 0;
      match.wickets = 0;
      match.legalBalls = 0;
      match.target = null;
      match.status = "live";
      ballHistory = [];

      io.to("demo").emit("match:update", getMatchState());
      io.to("demo").emit("balls:history", []);
    }, 5000);
  }
}

async function startMatchSimulator(io) {
  if (timer) return;

  try {
    await loadHistory();

    console.log("Ball history loaded from MongoDB!");
    console.log("Demo match simulator started!");

    timer = setInterval(() => {
      simulateBall(io);
    }, BALL_INTERVAL);
  } catch (error) {
    console.error("Simulator startup failed:", error.message);
  }
}

module.exports = {
  startMatchSimulator,
  getMatchState,
  getBallHistory: () => ballHistory,
};