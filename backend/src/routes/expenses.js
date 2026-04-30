const express = require("express");
const { validate, validateQuery } = require("../middleware/validate");
const {
  createExpenseSchema,
  listExpensesQuerySchema,
} = require("../schemas/expense");

function createExpenseRoutes(controller) {
  const router = express.Router();

  router.post("/", validate(createExpenseSchema), controller.create);
  router.get("/", validateQuery(listExpensesQuerySchema), controller.list);
  router.get("/export", controller.exportCsv);
  router.delete("/:id", controller.remove);

  return router;
}

module.exports = { createExpenseRoutes };
