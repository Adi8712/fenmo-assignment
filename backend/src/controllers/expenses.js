class ExpenseController {
  constructor(service) {
    this.service = service;
    this.create = this.create.bind(this);
    this.list = this.list.bind(this);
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
      const { category, sort } = req.query;
      const result = this.service.listExpenses({ category, sort });
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = { ExpenseController };
