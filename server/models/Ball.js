const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },

    matchId: {
      type: String,
      required: true,
      index: true,
    },

    cycle: {
      type: Number,
      required: true,
    },

    innings: {
      type: Number,
      required: true,
    },

    over: {
      type: String,
      required: true,
    },

    runs: {
      type: Number,
      default: 0,
    },

    extra: {
      type: Number,
      default: 0,
    },

    wicket: {
      type: Boolean,
      default: false,
    },

    outcome: {
      type: String,
      required: true,
    },

    commentary: {
      type: String,
      required: true,
    },

    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Ball", ballSchema);
