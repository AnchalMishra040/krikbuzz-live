const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true
    },

    battingTeam: {
      type: String,
      default: "India"
    },

    bowlingTeam: {
      type: String,
      default: "Australia"
    },

    runs: {
      type: Number,
      default: 0
    },

    wickets: {
      type: Number,
      default: 0
    },

    legalBalls: {
      type: Number,
      default: 0
    },

    innings: {
      type: Number,
      default: 1
    },

    target: {
      type: Number,
      default: null
    },

    status: {
      type: String,
      default: "live"
    },

    cycle: {
      type: Number,
      default: 1
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Match", matchSchema);