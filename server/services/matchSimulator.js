
const mongoose = require("mongoose");
const Ball = require("../models/Ball");
const Match = require("../models/Match");
const MatchResult = require("../models/MatchResult");
const Prediction = require("../models/Prediction");
const User = require("../models/User");

const { generateCommentary } = require("./commentaryService");

const BALL_INTERVAL = 3000;
const TRANSITION_DELAY = 5000;

let timer = null;
let transitionTimer = null;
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
      match.innings === 2 && match.target !== null
        ? Math.max(0, match.target - match.runs)
        : null,
    ballsRemaining: Math.max(
      0,
      match.totalOvers * 6 - match.legalBalls
    ),
  };
}

async function saveMatch(state = match, session = null) {
  await Match.updateOne(
    { matchId: state.id },
    {
      $set: {
        battingTeam: state.battingTeam,
        bowlingTeam: state.bowlingTeam,
        runs: state.runs,
        wickets: state.wickets,
        legalBalls: state.legalBalls,
        innings: state.innings,
        target: state.target,
        status: state.status,
        cycle: state.cycle,
      },
    },
    { upsert: true, session }
  );
}

async function loadMatch() {
  const savedMatch = await Match.findOne({
    matchId: match.id,
  }).lean();

  if (!savedMatch) {
    await saveMatch();
    console.log("Initial match score saved in MongoDB!");
    return;
  }

  match = {
    ...match,
    battingTeam: savedMatch.battingTeam,
    bowlingTeam: savedMatch.bowlingTeam,
    runs: savedMatch.runs,
    wickets: savedMatch.wickets,
    legalBalls: savedMatch.legalBalls,
    innings: savedMatch.innings,
    target: savedMatch.target,
    status: savedMatch.status,
    cycle: savedMatch.cycle,
  };

  console.log(
    `Match score loaded from MongoDB: ${match.runs}/${match.wickets}`
  );
}

async function loadHistory() {
  ballHistory = await Ball.find({
    matchId: match.id,
    cycle: match.cycle,
  })
    .sort({ timestamp: -1 })
    .limit(300)
    .lean();
}

function getFinishedStatus(state) {
  const inningsOver =
    state.legalBalls >= state.totalOvers * 6 ||
    state.wickets >= 10;

  const chaseComplete =
    state.innings === 2 &&
    state.target !== null &&
    state.runs >= state.target;

  if (inningsOver || chaseComplete) {
    return state.innings === 1
      ? "innings-break"
      : "completed";
  }

  return "live";
}

// Save final result and award points to correct predictions
async function saveMatchResult() {
  const firstInningsScore = match.target - 1;
  const secondInningsScore = match.runs;

  let winner;
  let resultText;

  if (secondInningsScore >= match.target) {
    winner = match.battingTeam;

    const wicketsRemaining = 10 - match.wickets;

    resultText =
      `${winner} won by ${wicketsRemaining} wickets`;
  } else if (secondInningsScore === firstInningsScore) {
    winner = "Tie";
    resultText = "Match tied!";
  } else {
    winner = match.bowlingTeam;

    const runDifference =
      firstInningsScore - secondInningsScore;

    resultText =
      `${winner} won by ${runDifference} runs`;
  }

  const result = await MatchResult.findOneAndUpdate(
    {
      matchId: match.id,
      cycle: match.cycle,
    },
    {
      $setOnInsert: {
        matchId: match.id,
        cycle: match.cycle,
        teamA: match.teamA,
        teamB: match.teamB,
        teamAScore: String(firstInningsScore),
        teamBScore: `${secondInningsScore}/${match.wickets} (${getOvers(match.legalBalls)} overs)`,
        winner,
        resultText,
        completedAt: new Date(),
      },
    },
    {
      upsert: true,
      new: true,
    }
  );

  console.log("Match result saved:", result.resultText);

  // Fetch all predictions for this match cycle
  const predictions = await Prediction.find({
    matchId: match.id,
    cycle: match.cycle,
    predictedWinner: winner,
    pointsAwarded: false,
  }).select("_id user");

  // Award 10 points exactly once per correct prediction
  for (const prediction of predictions) {
    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        const updatedPrediction =
          await Prediction.findOneAndUpdate(
            {
              _id: prediction._id,
              pointsAwarded: false,
            },
            {
              $set: { pointsAwarded: true },
            },
            {
              new: true,
              session,
            }
          );

        if (updatedPrediction) {
          await User.updateOne(
            { _id: prediction.user },
            { $inc: { points: 10 } },
            { session }
          );
        }
      });
    } finally {
      await session.endSession();
    }
  }

  console.log(
    `${predictions.length} correct predictions processed.`
  );

  return result;
}

async function simulateBall(io) {
  if (processing || match.status !== "live") return;

  processing = true;
  let session = null;

  try {
    const finishedStatus = getFinishedStatus(match);

    if (finishedStatus !== "live") {
      const finishedMatch = {
        ...match,
        status: finishedStatus,
      };

      await saveMatch(finishedMatch);
      match = finishedMatch;

      io.to(match.id).emit("match:update", getMatchState());

      scheduleTransition(io);
      return;
    }

    const outcomes = [
      0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 6, "W", "WD", "NB",
    ];

    const outcome =
      outcomes[Math.floor(Math.random() * outcomes.length)];

    let runs = 0;
    let extra = 0;
    let legal = true;

    const nextMatch = { ...match };

    if (outcome === "W") {
      nextMatch.wickets += 1;
    } else if (outcome === "WD" || outcome === "NB") {
      runs = 1;
      extra = 1;
      legal = false;
    } else {
      runs = outcome;
    }

    nextMatch.runs += runs;

    if (legal) nextMatch.legalBalls += 1;

    nextMatch.status = getFinishedStatus(nextMatch);
    deliveryNumber += 1;

    const ballEvent = {
      runs,
      extra,
      wicket: outcome === "W",
      outcome: String(outcome),
    };

    const commentary = await generateCommentary(
      ballEvent,
      nextMatch
    );

    const ball = {
      id: `${Date.now()}-${deliveryNumber}`,
      matchId: nextMatch.id,
      cycle: nextMatch.cycle,
      innings: nextMatch.innings,
      over: getOvers(nextMatch.legalBalls),
      ...ballEvent,
      commentary,
      timestamp: new Date(),
    };

    session = await mongoose.startSession();

    await session.withTransaction(async () => {
      await Ball.create([ball], { session });
      await saveMatch(nextMatch, session);
    });

    match = nextMatch;

    ballHistory.unshift(ball);

    if (ballHistory.length > 300) {
      ballHistory.pop();
    }

    io.to(match.id).emit("ball:new", ball);
    io.to(match.id).emit("match:update", getMatchState());

    console.log(
      `Saved ball ${ball.over} | Runs: ${runs} | Score: ${match.runs}/${match.wickets}`
    );

    if (match.status !== "live") {
      scheduleTransition(io);
    }
  } catch (error) {
    console.error("Ball and match save failed:", error.message);
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (error) {
        console.error("Session cleanup failed:", error.message);
      }
    }

    processing = false;
  }
}

function scheduleTransition(io) {
  if (transitionTimer) return;

  if (
    match.status !== "innings-break" &&
    match.status !== "completed"
  ) {
    return;
  }

  transitionTimer = setTimeout(async () => {
    const previousStatus = match.status;
    const nextMatch = { ...match };

    try {
      if (previousStatus === "innings-break") {
        const firstInningsScore = match.runs;

        nextMatch.innings = 2;
        nextMatch.battingTeam = match.teamB;
        nextMatch.bowlingTeam = match.teamA;
        nextMatch.runs = 0;
        nextMatch.wickets = 0;
        nextMatch.legalBalls = 0;
        nextMatch.target = firstInningsScore + 1;
        nextMatch.status = "live";
      } else if (previousStatus === "completed") {
        // Save result BEFORE resetting the match
        const result = await saveMatchResult();

        io.to(match.id).emit("match:result", result);

        nextMatch.cycle += 1;
        nextMatch.innings = 1;
        nextMatch.battingTeam = match.teamA;
        nextMatch.bowlingTeam = match.teamB;
        nextMatch.runs = 0;
        nextMatch.wickets = 0;
        nextMatch.legalBalls = 0;
        nextMatch.target = null;
        nextMatch.status = "live";
      }

      await saveMatch(nextMatch);
      match = nextMatch;

      if (previousStatus === "completed") {
        ballHistory = [];
        io.to(match.id).emit("balls:history", []);
      }

      io.to(match.id).emit("match:update", getMatchState());

      console.log(
        `Match transition saved: Cycle ${match.cycle}, Innings ${match.innings}`
      );
    } catch (error) {
      console.error("Match transition failed:", error.message);
    } finally {
      transitionTimer = null;

      if (
        match.status === "innings-break" ||
        match.status === "completed"
      ) {
        scheduleTransition(io);
      }
    }
  }, TRANSITION_DELAY);
}

async function startMatchSimulator(io) {
  if (timer) return;

  try {
    await loadMatch();
    await loadHistory();

    console.log("Ball history loaded from MongoDB!");
    console.log("Demo match simulator started!");

    if (
      match.status === "innings-break" ||
      match.status === "completed"
    ) {
      scheduleTransition(io);
    }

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
