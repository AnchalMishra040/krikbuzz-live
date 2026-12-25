const mongoose = require("mongoose");
const Ball = require("../models/Ball");
const Match = require("../models/Match");

const {
  generateCommentary,
} = require("./commentaryService");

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

// Convert legal balls into cricket overs
function getOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

// Prepare match information for frontend
function getMatchState() {
  return {
    ...match,

    overs: getOvers(match.legalBalls),

    runRate:
      match.legalBalls === 0
        ? "0.00"
        : (
            (match.runs / match.legalBalls) *
            6
          ).toFixed(2),

    requiredRuns:
      match.innings === 2 &&
      match.target !== null
        ? Math.max(
            0,
            match.target - match.runs
          )
        : null,

    ballsRemaining: Math.max(
      0,
      match.totalOvers * 6 -
        match.legalBalls
    ),
  };
}

// Save match score in MongoDB
async function saveMatch(
  state = match,
  session = null
) {
  await Match.updateOne(
    {
      matchId: state.id,
    },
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
    {
      upsert: true,
      session,
    }
  );
}

// Restore score after server restart
async function loadMatch() {
  const savedMatch = await Match.findOne({
    matchId: match.id,
  }).lean();

  if (!savedMatch) {
    await saveMatch();

    console.log(
      "Initial match score saved in MongoDB!"
    );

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

// Load saved ball history
async function loadHistory() {
  ballHistory = await Ball.find({
    matchId: match.id,
    cycle: match.cycle,
  })
    .sort({ timestamp: -1 })
    .limit(300)
    .lean();
}

// Check whether innings or match is finished
function getFinishedStatus(state) {
  const inningsOver =
    state.legalBalls >=
      state.totalOvers * 6 ||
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

// Simulate one live cricket delivery
async function simulateBall(io) {
  if (processing || match.status !== "live") {
    return;
  }

  // Prevent overlapping deliveries
  processing = true;

  let session = null;

  try {
    const finishedStatus =
      getFinishedStatus(match);

    // Prevent extra delivery after innings ends
    if (finishedStatus !== "live") {
      const finishedMatch = {
        ...match,
        status: finishedStatus,
      };

      await saveMatch(finishedMatch);

      match = finishedMatch;

      io.to(match.id).emit(
        "match:update",
        getMatchState()
      );

      scheduleTransition(io);

      return;
    }

    const outcomes = [
      0, 0, 0,
      1, 1, 1,
      2, 2, 3,
      4, 4, 6,
      "W", "WD", "NB",
    ];

    const outcome =
      outcomes[
        Math.floor(
          Math.random() * outcomes.length
        )
      ];

    let runs = 0;
    let extra = 0;
    let legal = true;

    const nextMatch = { ...match };

    if (outcome === "W") {
      nextMatch.wickets += 1;
    } else if (
      outcome === "WD" ||
      outcome === "NB"
    ) {
      runs = 1;
      extra = 1;
      legal = false;
    } else {
      runs = outcome;
    }

    nextMatch.runs += runs;

    if (legal) {
      nextMatch.legalBalls += 1;
    }

    nextMatch.status =
      getFinishedStatus(nextMatch);

    deliveryNumber += 1;

    // Data for this delivery
    const ballEvent = {
      runs,
      extra,
      wicket: outcome === "W",
      outcome: String(outcome),
    };

    // Generate Gemini AI commentary
    // Automatically uses fallback if unavailable
    const commentary =
      await generateCommentary(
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

    // Save ball and match atomically
    session = await mongoose.startSession();

    await session.withTransaction(async () => {
      await Ball.create(
        [ball],
        { session }
      );

      await saveMatch(
        nextMatch,
        session
      );
    });

    // Update memory only after database success
    match = nextMatch;

    ballHistory.unshift(ball);

    if (ballHistory.length > 300) {
      ballHistory.pop();
    }

    // Send ball and AI commentary to frontend
    io.to(match.id).emit(
      "ball:new",
      ball
    );

    // Send updated scoreboard
    io.to(match.id).emit(
      "match:update",
      getMatchState()
    );

    console.log(
      `Saved ball ${ball.over} | Runs: ${runs} | Score: ${match.runs}/${match.wickets}`
    );

    if (match.status !== "live") {
      scheduleTransition(io);
    }
  } catch (error) {
    console.error(
      "Ball and match save failed:",
      error.message
    );
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (error) {
        console.error(
          "Session cleanup failed:",
          error.message
        );
      }
    }

    processing = false;
  }
}

// Transition to next innings or new demo match
function scheduleTransition(io) {
  if (transitionTimer) return;

  if (
    match.status !== "innings-break" &&
    match.status !== "completed"
  ) {
    return;
  }

  transitionTimer = setTimeout(
    async () => {
      const previousStatus =
        match.status;

      const nextMatch = { ...match };

      try {
        if (
          previousStatus ===
          "innings-break"
        ) {
          const firstInningsScore =
            match.runs;

          nextMatch.innings = 2;
          nextMatch.battingTeam =
            match.teamB;
          nextMatch.bowlingTeam =
            match.teamA;
          nextMatch.runs = 0;
          nextMatch.wickets = 0;
          nextMatch.legalBalls = 0;
          nextMatch.target =
            firstInningsScore + 1;
          nextMatch.status = "live";
        } else if (
          previousStatus === "completed"
        ) {
          nextMatch.cycle += 1;
          nextMatch.innings = 1;
          nextMatch.battingTeam =
            match.teamA;
          nextMatch.bowlingTeam =
            match.teamB;
          nextMatch.runs = 0;
          nextMatch.wickets = 0;
          nextMatch.legalBalls = 0;
          nextMatch.target = null;
          nextMatch.status = "live";
        }

        // Save transition before notifying users
        await saveMatch(nextMatch);

        match = nextMatch;

        if (
          previousStatus === "completed"
        ) {
          ballHistory = [];

          io.to(match.id).emit(
            "balls:history",
            []
          );
        }

        io.to(match.id).emit(
          "match:update",
          getMatchState()
        );

        console.log(
          `Match transition saved: Cycle ${match.cycle}, Innings ${match.innings}`
        );
      } catch (error) {
        console.error(
          "Match transition failed:",
          error.message
        );
      } finally {
        transitionTimer = null;

        // Retry unsuccessful transition
        if (
          match.status ===
            "innings-break" ||
          match.status === "completed"
        ) {
          scheduleTransition(io);
        }
      }
    },
    TRANSITION_DELAY
  );
}

// Start live match simulator
async function startMatchSimulator(io) {
  if (timer) return;

  try {
    await loadMatch();

    await loadHistory();

    console.log(
      "Ball history loaded from MongoDB!"
    );

    console.log(
      "Demo match simulator started!"
    );

    // Resume pending transition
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
    console.error(
      "Simulator startup failed:",
      error.message
    );
  }
}

module.exports = {
  startMatchSimulator,
  getMatchState,
  getBallHistory: () => ballHistory,
};
