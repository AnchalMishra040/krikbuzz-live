
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const connectDB = require("./config/db");

const {
  startMatchSimulator,
  getMatchState,
  getBallHistory,
} = require("./services/matchSimulator");

const insightsRoutes = require("./routes/insightsRoutes");

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

app.get("/", (req, res) => {
  res.send("Welcome to Krikbuzz Live API!");
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    database: "connected",
    message: "Krikbuzz Live server is running!",
  });
});

app.get("/api/matches/demo", (req, res) => {
  res.json({
    success: true,
    match: getMatchState(),
  });
});

app.get("/api/matches/demo/balls", (req, res) => {
  res.json({
    success: true,
    balls: getBallHistory(),
  });
});

// AI Match Insights API
app.use("/api/insights", insightsRoutes);

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.join("demo");

  socket.emit("match:update", getMatchState());
  socket.emit("balls:history", getBallHistory());

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDB();
  await startMatchSimulator(io);

  server.listen(PORT, () => {
    console.log(`Krikbuzz server running on port ${PORT}`);
  });
}

startServer();
