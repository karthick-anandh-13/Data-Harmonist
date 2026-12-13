
import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/database.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`DataHarmonist server running on port ${PORT}`);
    console.log(`API: http://localhost:${PORT}/api/health`);
  });
};

startServer();
