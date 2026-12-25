
const { GoogleGenAI } = require("@google/genai");

// Initialize Gemini
const apiKey = process.env.GEMINI_API_KEY;

const ai = apiKey
  ? new GoogleGenAI({ apiKey })
  : null;

const MODEL =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

let aiRequestPending = false;

// Rule-based fallback commentary
function fallbackCommentary(ball, match) {
  const { runs, wicket, outcome } = ball;

  const battingTeam = match.battingTeam;
  const bowlingTeam = match.bowlingTeam;

  if (wicket || outcome === "W") {
    return `OUT! A huge breakthrough for ${bowlingTeam}! ${battingTeam} lose another wicket.`;
  }

  if (outcome === "WD") {
    return `Wide ball! An extra run for ${battingTeam}.`;
  }

  if (outcome === "NB") {
    return `No ball! An extra run for ${battingTeam}.`;
  }

  if (runs === 6) {
    return `SIX! What a magnificent hit! Six valuable runs for ${battingTeam}.`;
  }

  if (runs === 4) {
    return "FOUR! Beautifully timed! The ball races away to the boundary.";
  }

  if (runs === 0) {
    return `A dot ball. Excellent bowling from ${bowlingTeam}.`;
  }

  if (runs === 1) {
    return "Good running between the wickets. They take a single.";
  }

  if (runs === 2) {
    return "They come back for two. Good running!";
  }

  if (runs === 3) {
    return "Excellent running! Three runs added to the total.";
  }

  return `${runs} runs added to the scoreboard.`;
}

// Generate live AI commentary
async function generateCommentary(ball, match) {
  const fallback = fallbackCommentary(ball, match);

  if (!ai || aiRequestPending) {
    return fallback;
  }

  const prompt = `
You are a professional live cricket commentator.

Write ONE short, natural and exciting English commentary
sentence for the latest delivery.

Use only the match information provided.
Do not invent player names, match events or statistics.
Do not use markdown, hashtags or quotation marks.
Maximum 25 words.

Match information:
Batting team: ${match.battingTeam}
Bowling team: ${match.bowlingTeam}
Innings: ${match.innings}
Score: ${match.runs}/${match.wickets}
Legal balls completed: ${match.legalBalls}
Target: ${match.target ?? "Not applicable"}
Runs on this delivery: ${ball.runs}
Outcome: ${ball.outcome}
Wicket: ${ball.wicket ? "Yes" : "No"}

Return only the commentary sentence.
`;

  aiRequestPending = true;

  try {
    const request = ai.models.generateContent({
      model: MODEL,
      contents: prompt,
    });

    request.then(
      () => {
        aiRequestPending = false;
      },
      () => {
        aiRequestPending = false;
      }
    );

    let timeoutId;

    const timeout = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error("Gemini response timeout"));
      }, 12000);
    });

    let response;

    try {
      response = await Promise.race([request, timeout]);
    } finally {
      clearTimeout(timeoutId);
    }

    const commentary = response.text?.trim();

    if (!commentary) {
      throw new Error("Empty Gemini response");
    }

    console.log("AI commentary generated successfully!");

    return commentary;
  } catch (error) {
    console.warn("Gemini fallback:", error.message);
    return fallback;
  }
}

// Generate AI match insights from actual match data
async function generateMatchInsights(question, match, recentBalls) {
  if (!ai) {
    throw new Error("Gemini API is not configured.");
  }

  const recentDeliveries = recentBalls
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

Answer the fan's question using ONLY the match data below.

Rules:
- Be clear, friendly and easy to understand.
- Keep the answer within 100 words.
- Never invent player names, statistics or match events.
- If information is unavailable, clearly say so.
- Distinguish facts from predictions.
- Do not claim a team will definitely win.
- Explain calculations briefly when relevant.

CURRENT MATCH DATA:
${JSON.stringify(matchContext, null, 2)}

RECENT DELIVERIES:
${JSON.stringify(recentDeliveries, null, 2)}

FAN QUESTION:
${question}

Give the answer directly.
`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
  });

  const answer = response.text?.trim();

  if (!answer) {
    throw new Error("Gemini returned an empty answer.");
  }

  return answer;
}

module.exports = {
  generateCommentary,
  fallbackCommentary,
  generateMatchInsights,
};
