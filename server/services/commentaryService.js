const { GoogleGenAI } = require("@google/genai");

// Read API key from server/.env
const apiKey = process.env.GEMINI_API_KEY;

// Initialize Gemini only when key exists
const ai = apiKey
  ? new GoogleGenAI({ apiKey })
  : null;

// Model can be changed through .env if needed
const MODEL =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

let aiRequestPending = false;

// Existing rule-based fallback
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

// Generate real AI commentary
async function generateCommentary(ball, match) {
  const fallback = fallbackCommentary(ball, match);

  // Keep the match working without Gemini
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

    // Release the request lock when the API call settles
    request.then(
      () => {
        aiRequestPending = false;
      },
      () => {
        aiRequestPending = false;
      }
    );

    // Don't delay the live match indefinitely
    let timeoutId;

    const timeout = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error("Gemini response timeout"));
      }, 12000);
    });

    let response;

    try {
      response = await Promise.race([
        request,
        timeout,
      ]);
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
    console.warn(
      "Gemini fallback:",
      error.message
    );

    return fallback;
  }
}

module.exports = {
  generateCommentary,
  fallbackCommentary,
};
