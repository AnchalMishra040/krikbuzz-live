
const Prediction = require("../models/Prediction");
const MatchResult = require("../models/MatchResult");
const { getMatchState } = require("../services/matchSimulator");

const submitPrediction = async (req, res) => {
  try {
    const { predictedWinner } = req.body;

    if (!["India", "Australia"].includes(predictedWinner)) {
      return res.status(400).json({
        success: false,
        message: "Please select India or Australia.",
      });
    }

    const match = getMatchState();

    if (match.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "This match has already completed.",
      });
    }

    const existingResult = await MatchResult.findOne({
      matchId: match.id,
      cycle: match.cycle,
    });

    if (existingResult) {
      return res.status(400).json({
        success: false,
        message: "Predictions are closed for this match.",
      });
    }

    const existingPrediction = await Prediction.findOne({
      user: req.user._id,
      matchId: match.id,
      cycle: match.cycle,
    });

    if (existingPrediction) {
      return res.status(409).json({
        success: false,
        message: "You have already predicted for this match.",
      });
    }

    const prediction = await Prediction.create({
      user: req.user._id,
      matchId: match.id,
      cycle: match.cycle,
      predictedWinner,
    });

    return res.status(201).json({
      success: true,
      message: "Prediction submitted successfully!",
      prediction,
    });
  } catch (error) {
    console.error("Prediction Error:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already predicted for this match.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to submit prediction.",
    });
  }
};

const getMyPrediction = async (req, res) => {
  try {
    const match = getMatchState();

    const prediction = await Prediction.findOne({
      user: req.user._id,
      matchId: match.id,
      cycle: match.cycle,
    });

    return res.status(200).json({
      success: true,
      prediction,
    });
  } catch (error) {
    console.error("My Prediction Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch your prediction.",
    });
  }
};

module.exports = {
  submitPrediction,
  getMyPrediction,
};
