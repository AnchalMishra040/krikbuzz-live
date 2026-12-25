
const express = require("express");

const {
  submitPrediction,
  getMyPrediction,
} = require("../controllers/predictionController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/submit", protect, submitPrediction);
router.get("/my", protect, getMyPrediction);

module.exports = router;
