const express = require("express");
const cors = require("cors");
const path = require("path");

const { initializeDatabase } = require("./db");
const { ExpenseRepository } = require("./repositories/expenses");
const { ExpenseService } = require("./services/expenses");
const { ExpenseController } = require("./controllers/expenses");
const { createExpenseRoutes } = require("./routes/expenses");
const { errorHandler } = require("./middleware/errorHandler");

function createApp(dbPath) {
  const app = express();

  const db = initializeDatabase(dbPath);
  const repository = new ExpenseRepository(db);
  const service = new ExpenseService(repository, db);
  const controller = new ExpenseController(service);

  app.use(cors());
  app.use(express.json());

  app.use("/expenses", createExpenseRoutes(controller));

  app.get("/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  const frontendPath = path.join(__dirname, "..", "..", "frontend");
  app.use(express.static(frontendPath));

  app.use(errorHandler);

  return { app, db };
}

module.exports = { createApp };
