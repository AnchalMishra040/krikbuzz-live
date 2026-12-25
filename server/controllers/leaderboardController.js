
const User = require("../models/User");

const getLeaderboard = async (req, res) => {
  try {
    const users = await User.find({ role: "fan" })
      .select("name points")
      .sort({ points: -1, name: 1 })
      .limit(50)
      .lean();

    const leaderboard = users.map((user, index) => ({
      rank: index + 1,
      name: user.name,
      points: user.points,
    }));

    return res.status(200).json({
      success: true,
      leaderboard,
    });
  } catch (error) {
    console.error("Leaderboard Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to load leaderboard.",
    });
  }
};

module.exports = { getLeaderboard };
