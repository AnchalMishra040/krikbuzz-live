
const { GoogleGenAI } = require("@google/genai");

const apiKey = process.env.GEMINI_API_KEY;

const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const MODEL =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

// Rule-based live cricket commentary
function fallbackCommentary(ball, match) {
  const { runs, wicket, outcome } = ball;

  const battingTeam = match.battingTeam;
  const bowlingTeam = match.bowlingTeam;

  if (wicket || outcome === "W") {
    return `OUT! A huge breakthrough for ${bowlingTeam}! ${battingTeam} lose another wicket.`;
  }

  if (outcome === "WD") return `Wide ball! An extra run for ${battingTeam}.`;
  if (outcome === "NB") return `No ball! An extra run for ${battingTeam}.`;
  if (runs === 6) return `SIX! What a magnificent hit! Six valuable runs for ${battingTeam}.`;
  if (runs === 4) return "FOUR! Beautifully timed! The ball races away to the boundary.";
  if (runs === 0) return `A dot ball. Excellent bowling from ${bowlingTeam}.`;
  if (runs === 1) return "Good running between the wickets. They take a single.";
  if (runs === 2) return "They come back for two. Good running!";
  if (runs === 3) return "Excellent running! Three runs added to the total.";

  return `${runs} runs added to the scoreboard.`;
}

async function generateCommentary(ball, match) {
  return fallbackCommentary(ball, match);
}

// Generate useful insights without depending on Gemini
function generateFallbackInsights(question, match, recentBalls) {
  const runs = Number(match.runs) || 0;
  const wickets = Number(match.wickets) || 0;
  const runRate = Number(match.runRate) || 0;
  const requiredRuns = Number(match.requiredRuns) || 0;
  const ballsRemaining = Number(match.ballsRemaining) || 0;
  const target = Number(match.target) || 0;

  const battingTeam = match.battingTeam || "Batting team";
  const bowlingTeam = match.bowlingTeam || "Bowling team";

  const recent = (recentBalls || []).slice(0, 10);

  const recentRuns = recent.reduce(
    (total, ball) => total + (Number(ball.runs) || 0),
    0
  );

  const recentWickets = recent.filter(
    (ball) => ball.wicket || ball.outcome === "W"
  ).length;

  const remainingOvers = Math.floor(ballsRemaining / 6);
  const remainingBalls = ballsRemaining % 6;

  const requiredRate =
    ballsRemaining > 0
      ? (requiredRuns / ballsRemaining) * 6
      : 0;

  const q = String(question || "").toLowerCase();

  let analysis = "";

  if (match.status === "completed") {
    analysis = `The match is completed. Final available score: ${runs}/${wickets}.`;
  } else if (match.innings === 2 && ballsRemaining > 0) {
    analysis =
      `${battingTeam} need ${requiredRuns} runs from ${ballsRemaining} balls ` +
      `to reach the target of ${target}. Their current run rate is ${runRate.toFixed(2)}, ` +
      `while the required run rate is ${requiredRate.toFixed(2)}. `;

    if (requiredRate > runRate) {
      analysis += "The batting team needs to accelerate the scoring.";
    } else {
      analysis += "The batting team is currently scoring at a rate that keeps the chase competitive.";
    }
  } else {
    analysis =
      `${battingTeam} have scored ${runs}/${wickets} in ${match.overs || "the current overs"}. ` +
      `Their run rate is ${runRate.toFixed(2)}.`;
  }

  if (recent.length > 0) {
    analysis +=
      ` In the last ${recent.length} recorded deliveries, ` +
      `${recentRuns} runs were scored and ${recentWickets} wickets fell.`;
  }

  if (wickets >= 8) {
    analysis += ` ${battingTeam} have lost ${wickets} wickets, so the remaining batting resources are limited.`;
  } else if (wickets <= 2) {
    analysis += ` ${battingTeam} still have wickets available, which gives them room to build or accelerate their innings.`;
  }

  if (q.includes("win") || q.includes("winner") || q.includes("prediction")) {
    analysis +=
      " This is a data-based match assessment, not a guaranteed prediction. The final result will depend on upcoming deliveries.";
  } else if (q.includes("required rate") || q.includes("run rate")) {
    analysis +=
      ` Required run rate: ${requiredRate.toFixed(2)} runs per over.`;
  } else if (q.includes("recent") || q.includes("last ball")) {
    analysis +=
      ` Recent recorded runs: ${recentRuns}; recent wickets: ${recentWickets}.`;
  } else if (q.includes("bowling")) {
    analysis +=
      ` ${bowlingTeam} can put pressure on the batting side by taking wickets and controlling the run rate.`;
  }

  return `📊 Krikbuzz Match Analysis\n\n${analysis}\n\nNote: This analysis uses live match statistics because Gemini AI is temporarily unavailable.`;
}

// AI Match Insights with automatic fallback
async function generateMatchInsights(question, match, recentBalls) {
  if (!ai) {
    console.log("Gemini unavailable. Using fallback insights.");
    return generateFallbackInsights(question, match, recentBalls);
  }

  const recentDeliveries = (recentBalls || [])
    .slice(0, 10)
    .map((ball) => ({
      over: ball.over,
      runs: ball.runs,
      outcome: ball.outcome,
      wicket: ball.wicket,
    }));

  const matchContext = {
    teamA: match.teamA,
    teamB: match.teamB,
    battingTeam: match.battingTeam,
    bowlingTeam: match.bowlingTeam,
    innings: match.innings,
    score: `${match.runs}/${match.wickets}`,
    overs: match.overs,
    runRate: match.runRate,
    target: match.target,
    requiredRuns: match.requiredRuns,
    ballsRemaining: match.ballsRemaining,
    status: match.status,
  };

  const prompt = `
You are Krikbuzz Live's cricket analyst.

Answer using ONLY the supplied match data.
Keep the answer under 100 words.
Never invent player names or statistics.
Clearly distinguish facts from predictions.
Never guarantee a winner.

MATCH DATA:
${JSON.stringify(matchContext)}

RECENT DELIVERIES:
${JSON.stringify(recentDeliveries)}

FAN QUESTION:
${question}

Answer directly.
`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
    });

    const answer = response.text?.trim();

    if (!answer) {
      throw new Error("Gemini returned an empty answer.");
    }

    console.log("AI Match Insights generated successfully!");
    return answer;
  } catch (error) {
    console.error(
      "Gemini unavailable. Switching to fallback insights:",
      error.message
    );

    return generateFallbackInsights(question, match, recentBalls);
  }
}

module.exports = {
  generateCommentary,
  fallbackCommentary,
  generateMatchInsights,
};
