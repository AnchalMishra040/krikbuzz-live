const express = require("express");

const {
  askMatchInsights,
} = require("../controllers/insightsController");

const router = express.Router();

router.post("/ask", askMatchInsights);

module.exports = router;
