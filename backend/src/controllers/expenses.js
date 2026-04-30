class ExpenseController {
  constructor(service) {
    this.service = service;
    this.create = this.create.bind(this);
    this.list = this.list.bind(this);
    this.remove = this.remove.bind(this);
    this.exportCsv = this.exportCsv.bind(this);
  }

  create(req, res, next) {
    try {
      const idempotencyKey = req.headers["idempotency-key"] || null;
      const { expense, statusCode } = this.service.createExpense(
        req.body,
        idempotencyKey,
      );
      return res.status(statusCode).json(expense);
    } catch (err) {
      next(err);
    }
  }

  list(req, res, next) {
    try {
      const { category, sort, startDate, endDate, page, limit } = req.query;
      const result = this.service.listExpenses(
        { category, sort, startDate, endDate },
        { page, limit },
      );
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  remove(req, res, next) {
    try {
      const { id } = req.params;
      this.service.deleteExpense(id);
      return res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  exportCsv(req, res, next) {
    try {
      const csv = this.service.exportCsv();
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=expenses.csv");
      return res.status(200).send(csv);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = { ExpenseController };
