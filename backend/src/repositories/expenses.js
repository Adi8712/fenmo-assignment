class ExpenseRepository {
  constructor(db) {
    this.db = db;

    this._insertExpense = db.prepare(`
      INSERT INTO expenses (id, amount_paise, category, description, date, created_at)
      VALUES (@id, @amount_paise, @category, @description, @date, @created_at)
    `);

    this._selectAll = db.prepare(`
      SELECT id, amount_paise, category, description, date, created_at
      FROM expenses
    `);

    this._selectByCategory = db.prepare(`
      SELECT id, amount_paise, category, description, date, created_at
      FROM expenses
      WHERE category = @category
    `);

    this._selectAllSorted = db.prepare(`
      SELECT id, amount_paise, category, description, date, created_at
      FROM expenses
      ORDER BY date DESC, created_at DESC
    `);

    this._selectByCategorySorted = db.prepare(`
      SELECT id, amount_paise, category, description, date, created_at
      FROM expenses
      WHERE category = @category
      ORDER BY date DESC, created_at DESC
    `);

    this._selectById = db.prepare(`
      SELECT id, amount_paise, category, description, date, created_at
      FROM expenses
      WHERE id = @id
    `);

    this._insertIdempotencyKey = db.prepare(`
      INSERT INTO idempotency_keys (key, request_hash, response, status_code, created_at)
      VALUES (@key, @request_hash, @response, @status_code, @created_at)
    `);

    this._selectIdempotencyKey = db.prepare(`
      SELECT key, request_hash, response, status_code, created_at
      FROM idempotency_keys
      WHERE key = @key
    `);
  }

  create(expense) {
    return this._insertExpense.run(expense);
  }

  findAll({ category, sort } = {}) {
    const hasCategory = category && category.trim().length > 0;
    const hasSortDesc = sort === "date_desc";

    if (hasCategory && hasSortDesc) {
      return this._selectByCategorySorted.all({ category });
    }
    if (hasCategory) {
      return this._selectByCategory.all({ category });
    }
    if (hasSortDesc) {
      return this._selectAllSorted.all();
    }
    return this._selectAll.all();
  }

  findById(id) {
    return this._selectById.get({ id });
  }

  saveIdempotencyKey(record) {
    return this._insertIdempotencyKey.run(record);
  }

  findIdempotencyKey(key) {
    return this._selectIdempotencyKey.get({ key });
  }
}

module.exports = { ExpenseRepository };
