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

    this._deleteById = db.prepare(`
      DELETE FROM expenses
      WHERE id = @id
    `);
  }

  create(expense) {
    return this._insertExpense.run(expense);
  }

  findAll(filters = {}, pagination = null) {
    let sql = `
      SELECT id, amount_paise, category, description, date, created_at
      FROM expenses
      WHERE 1=1
    `;
    const params = {};

    if (filters.category && filters.category.trim().length > 0) {
      sql += ` AND category = @category`;
      params.category = filters.category.trim();
    }

    if (filters.startDate) {
      sql += ` AND date >= @startDate`;
      params.startDate = filters.startDate;
    }

    if (filters.endDate) {
      sql += ` AND date <= @endDate`;
      params.endDate = filters.endDate;
    }

    if (filters.sort === "date_desc") {
      sql += ` ORDER BY date DESC, created_at DESC`;
    } else if (filters.sort === "date_asc") {
      sql += ` ORDER BY date ASC, created_at ASC`;
    } else {
      sql += ` ORDER BY created_at DESC`;
    }

    if (pagination) {
      sql += ` LIMIT @limit OFFSET @offset`;
      params.limit = pagination.limit;
      params.offset = (pagination.page - 1) * pagination.limit;
    }

    return this.db.prepare(sql).all(params);
  }

  getStats(filters = {}) {
    let sql = `
      SELECT category, COUNT(*) as count, SUM(amount_paise) as total
      FROM expenses
      WHERE 1=1
    `;
    const params = {};

    if (filters.category && filters.category.trim().length > 0) {
      sql += ` AND category = @category`;
      params.category = filters.category.trim();
    }

    if (filters.startDate) {
      sql += ` AND date >= @startDate`;
      params.startDate = filters.startDate;
    }

    if (filters.endDate) {
      sql += ` AND date <= @endDate`;
      params.endDate = filters.endDate;
    }

    sql += ` GROUP BY category`;

    return this.db.prepare(sql).all(params);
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

  delete(id) {
    return this._deleteById.run({ id });
  }
}

module.exports = { ExpenseRepository };
