const { createApp } = require("./app");

const PORT = process.env.PORT || 3000;

const { app, db } = createApp();

const server = app.listen(PORT, () => {
  console.log(
    `[fenmo] Expense Tracker API running on http://localhost:${PORT}`,
  );
  console.log(
    `[fenmo] Frontend available at http://localhost:${PORT}/index.html`,
  );
});

function shutdown() {
  console.log("\n[fenmo] Shutting down gracefully...");
  server.close(() => {
    db.close();
    console.log("[fenmo] Database connection closed. Goodbye.");
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
