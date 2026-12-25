
const {
  generateMatchInsights,
} = require("../services/commentaryService");

const {
  getMatchState,
  getBallHistory,
} = require("../services/matchSimulator");

const askMatchInsights = async (req, res) => {
  try {
    const { question } = req.body;

    if (
      !question ||
      typeof question !== "string" ||
      !question.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question.",
      });
    }

    if (question.trim().length > 300) {
      return res.status(400).json({
        success: false,
        message: "Question must be under 300 characters.",
      });
    }

    const match = getMatchState();
    const balls = getBallHistory();

    const recentBalls = balls.filter(
      (ball) => ball.innings === match.innings
    );

    const answer = await generateMatchInsights(
      question.trim(),
      match,
      recentBalls
    );

    return res.status(200).json({
      success: true,
      question: question.trim(),
      answer,
    });
  } catch (error) {
    console.error("AI Insights Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to generate AI insights right now. Please try again.",
    });
  }
};

module.exports = {
  askMatchInsights,
};
