
const mongoose = require("mongoose");

const matchResultSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
    },
    cycle: {
      type: Number,
      required: true,
    },
    teamA: {
      type: String,
      required: true,
    },
    teamB: {
      type: String,
      required: true,
    },
    teamAScore: {
      type: String,
      required: true,
    },
    teamBScore: {
      type: String,
      required: true,
    },
    winner: {
      type: String,
      default: "Tie",
    },
    resultText: {
      type: String,
      required: true,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

matchResultSchema.index(
  { matchId: 1, cycle: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "MatchResult",
  matchResultSchema
);
