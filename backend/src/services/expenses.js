const crypto = require("crypto");
const { toPaise, fromPaise } = require("../utils/money");

class ExpenseService {
  constructor(repository, db) {
    this.repository = repository;
    this.db = db;
  }

  createExpense(data, idempotencyKey) {
    const requestHash = this._hashRequestBody(data);

    if (idempotencyKey) {
      const existing = this.repository.findIdempotencyKey(idempotencyKey);

      if (existing) {
        if (existing.request_hash === requestHash) {
          return {
            expense: JSON.parse(existing.response),
            statusCode:
              existing.status_code === 201 ? 200 : existing.status_code,
          };
        }

        const error = new Error(
          "Idempotency key has already been used with a different request payload",
        );
        error.statusCode = 422;
        throw error;
      }
    }

    const now = new Date().toISOString();
    const expense = {
      id: crypto.randomUUID(),
      amount_paise: toPaise(data.amount),
      category: data.category,
      description: data.description || "",
      date: data.date,
      created_at: now,
    };

    const responseExpense = this._toResponseFormat(expense);
    const statusCode = 201;

    const insertTransaction = this.db.transaction(() => {
      this.repository.create(expense);

      if (idempotencyKey) {
        this.repository.saveIdempotencyKey({
          key: idempotencyKey,
          request_hash: requestHash,
          response: JSON.stringify(responseExpense),
          status_code: statusCode,
          created_at: now,
        });
      }
    });

    insertTransaction();

    return { expense: responseExpense, statusCode };
  }

  listExpenses(filters = {}, pagination = { page: 1, limit: 10 }) {
    const statsRows = this.repository.getStats(filters);

    let totalPaise = 0;
    let totalItems = 0;
    const summary = {};

    for (const row of statsRows) {
      totalPaise += row.total;
      totalItems += row.count;
      summary[row.category] = {
        total: fromPaise(row.total),
        count: row.count,
      };
    }

    const rows = this.repository.findAll(filters, pagination);
    const expenses = rows.map((row) => this._toResponseFormat(row));

    const totalPages = Math.ceil(totalItems / pagination.limit) || 1;

    return {
      expenses,
      total: fromPaise(totalPaise),
      summary,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        totalItems,
        totalPages,
      },
    };
  }

  deleteExpense(id) {
    const existing = this.repository.findById(id);
    if (!existing) {
      const error = new Error("Expense not found");
      error.statusCode = 404;
      throw error;
    }

    this.repository.delete(id);
    return { success: true };
  }

  exportCsv() {
    const expenses = this.repository
      .findAll({})
      .map((row) => this._toResponseFormat(row));

    const header = "Date,Category,Description,Amount\n";
    const rows = expenses
      .map((e) => {
        // Escape quotes in description
        const desc = e.description
          ? `"${e.description.replace(/"/g, '""')}"`
          : "";
        return `${e.date},"${e.category}",${desc},${e.amount.toFixed(2)}`;
      })
      .join("\n");

    return header + rows;
  }

  _toResponseFormat(row) {
    return {
      id: row.id,
      amount: fromPaise(row.amount_paise),
      category: row.category,
      description: row.description,
      date: row.date,
      created_at: row.created_at,
    };
  }

  _hashRequestBody(body) {
    const normalized = JSON.stringify(body, Object.keys(body).sort());
    return crypto.createHash("sha256").update(normalized).digest("hex");
  }
}

module.exports = { ExpenseService };
