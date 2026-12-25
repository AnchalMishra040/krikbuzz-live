
const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    matchId: {
      type: String,
      required: true,
    },
    cycle: {
      type: Number,
      required: true,
    },
    predictedWinner: {
      type: String,
      enum: ["India", "Australia"],
      required: true,
    },
    pointsAwarded: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

predictionSchema.index(
  { user: 1, matchId: 1, cycle: 1 },
  { unique: true }
);

module.exports = mongoose.model("Prediction", predictionSchema);
