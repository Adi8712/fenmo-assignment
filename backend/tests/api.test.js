const { createApp } = require("../src/app");

let app, db;

beforeAll(() => {
  const result = createApp(":memory:");
  app = result.app;
  db = result.db;
});

afterAll(() => {
  db.close();
});

const request = require("supertest");

describe("Expense API", () => {
  describe("POST /expenses", () => {
    test("creates an expense and returns 201", async () => {
      const res = await request(app).post("/expenses").send({
        amount: 150.5,
        category: "Food",
        description: "Lunch at cafe",
        date: "2025-04-15",
      });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        amount: 150.5,
        category: "Food",
        description: "Lunch at cafe",
        date: "2025-04-15",
      });
      expect(res.body.id).toBeDefined();
      expect(res.body.created_at).toBeDefined();
    });

    test("returns 400 for negative amount", async () => {
      const res = await request(app).post("/expenses").send({
        amount: -10,
        category: "Food",
        description: "test",
        date: "2025-04-15",
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    test("returns 400 for empty category", async () => {
      const res = await request(app).post("/expenses").send({
        amount: 10,
        category: "",
        description: "test",
        date: "2025-04-15",
      });

      expect(res.status).toBe(400);
    });

    test("returns 400 for invalid date", async () => {
      const res = await request(app).post("/expenses").send({
        amount: 10,
        category: "Food",
        description: "test",
        date: "2025-13-45",
      });

      expect(res.status).toBe(400);
    });

    test("allows zero amount", async () => {
      const res = await request(app).post("/expenses").send({
        amount: 0,
        category: "Misc",
        description: "Free item",
        date: "2025-04-15",
      });

      expect(res.status).toBe(201);
      expect(res.body.amount).toBe(0);
    });

    test("handles amount with floating-point precision", async () => {
      const res = await request(app).post("/expenses").send({
        amount: 19.99,
        category: "Shopping",
        description: "Precision test",
        date: "2025-04-15",
      });

      expect(res.status).toBe(201);
      expect(res.body.amount).toBe(19.99);
    });
  });

  describe("Idempotency", () => {
    test("returns 200 for duplicate request with same idempotency key", async () => {
      const key = "test-idemp-key-1";
      const body = {
        amount: 200,
        category: "Transport",
        description: "Cab ride",
        date: "2025-04-16",
      };

      const res1 = await request(app)
        .post("/expenses")
        .set("Idempotency-Key", key)
        .send(body);

      expect(res1.status).toBe(201);

      const res2 = await request(app)
        .post("/expenses")
        .set("Idempotency-Key", key)
        .send(body);

      expect(res2.status).toBe(200);
      expect(res2.body.id).toBe(res1.body.id);
    });

    test("returns 422 for same key with different payload", async () => {
      const key = "test-idemp-key-2";

      await request(app).post("/expenses").set("Idempotency-Key", key).send({
        amount: 100,
        category: "Food",
        description: "First",
        date: "2025-04-16",
      });

      const res = await request(app)
        .post("/expenses")
        .set("Idempotency-Key", key)
        .send({
          amount: 999,
          category: "Different",
          description: "Second",
          date: "2025-04-16",
        });

      expect(res.status).toBe(422);
    });

    test("creates separate expenses without idempotency key", async () => {
      const body = {
        amount: 50,
        category: "Snacks",
        description: "Same body",
        date: "2025-04-16",
      };

      const res1 = await request(app).post("/expenses").send(body);
      const res2 = await request(app).post("/expenses").send(body);

      expect(res1.status).toBe(201);
      expect(res2.status).toBe(201);
      expect(res1.body.id).not.toBe(res2.body.id);
    });
  });

  describe("GET /expenses", () => {
    test("returns all expenses with total", async () => {
      const res = await request(app).get("/expenses");

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.expenses)).toBe(true);
      expect(typeof res.body.total).toBe("number");
      expect(res.body.summary).toBeDefined();
    });

    test("filters by category", async () => {
      await request(app).post("/expenses").send({
        amount: 100,
        category: "FilterTest",
        description: "a",
        date: "2025-04-17",
      });
      await request(app).post("/expenses").send({
        amount: 200,
        category: "FilterTest",
        description: "b",
        date: "2025-04-18",
      });
      await request(app).post("/expenses").send({
        amount: 300,
        category: "OtherCat",
        description: "c",
        date: "2025-04-18",
      });

      const res = await request(app).get("/expenses?category=FilterTest");

      expect(res.status).toBe(200);
      expect(res.body.expenses.every((e) => e.category === "FilterTest")).toBe(
        true,
      );
      expect(res.body.total).toBe(300);
    });

    test("sorts by date descending", async () => {
      const res = await request(app).get("/expenses?sort=date_desc");

      expect(res.status).toBe(200);
      const dates = res.body.expenses.map((e) => e.date);
      for (let i = 1; i < dates.length; i++) {
        expect(dates[i] <= dates[i - 1]).toBe(true);
      }
    });

    test("filters and sorts together", async () => {
      const res = await request(app).get(
        "/expenses?category=FilterTest&sort=date_desc",
      );

      expect(res.status).toBe(200);
      expect(res.body.expenses.every((e) => e.category === "FilterTest")).toBe(
        true,
      );
      const dates = res.body.expenses.map((e) => e.date);
      for (let i = 1; i < dates.length; i++) {
        expect(dates[i] <= dates[i - 1]).toBe(true);
      }
    });

    test("returns empty array for non-existent category", async () => {
      const res = await request(app).get("/expenses?category=NonExistent");

      expect(res.status).toBe(200);
      expect(res.body.expenses).toHaveLength(0);
      expect(res.body.total).toBe(0);
    });

    test("filters by date range", async () => {
      await request(app).post("/expenses").send({
        amount: 10,
        category: "DateTest",
        description: "old",
        date: "2025-01-01",
      });
      await request(app).post("/expenses").send({
        amount: 20,
        category: "DateTest",
        description: "mid",
        date: "2025-01-15",
      });
      await request(app).post("/expenses").send({
        amount: 30,
        category: "DateTest",
        description: "new",
        date: "2025-01-31",
      });

      const res = await request(app).get(
        "/expenses?category=DateTest&startDate=2025-01-10&endDate=2025-01-20",
      );

      expect(res.status).toBe(200);
      expect(res.body.expenses).toHaveLength(1);
      expect(res.body.expenses[0].date).toBe("2025-01-15");
      expect(res.body.total).toBe(20);
    });
  });

  describe("DELETE /expenses/:id", () => {
    test("deletes an existing expense and returns 204", async () => {
      // Create an expense to delete
      const createRes = await request(app).post("/expenses").send({
        amount: 50,
        category: "ToDelete",
        description: "Will be deleted",
        date: "2025-04-20",
      });
      const id = createRes.body.id;

      // Delete it
      const deleteRes = await request(app).delete(`/expenses/${id}`);
      expect(deleteRes.status).toBe(204);

      // Verify it's gone
      const getRes = await request(app).get("/expenses");
      const found = getRes.body.expenses.find((e) => e.id === id);
      expect(found).toBeUndefined();
    });

    test("returns 404 for non-existent expense", async () => {
      const res = await request(app).delete("/expenses/non-existent-id");
      expect(res.status).toBe(404);
    });
  });

  describe("GET /expenses/export", () => {
    test("returns CSV file", async () => {
      const res = await request(app).get("/expenses/export");
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toMatch(/text\/csv/);
      expect(res.headers["content-disposition"]).toMatch(
        /attachment; filename=expenses.csv/,
      );
      expect(res.text).toContain("Date,Category,Description,Amount");
    });
  });
});

describe("Money Utilities", () => {
  const { toPaise, fromPaise } = require("../src/utils/money");

  test("converts rupees to paise correctly", () => {
    expect(toPaise(150.5)).toBe(15050);
    expect(toPaise(0)).toBe(0);
    expect(toPaise(1)).toBe(100);
    expect(toPaise(0.01)).toBe(1);
  });

  test("handles floating-point edge cases", () => {
    expect(toPaise(19.99)).toBe(1999);
    expect(toPaise(0.1 + 0.2)).toBe(30);
  });

  test("converts paise back to rupees", () => {
    expect(fromPaise(15050)).toBe(150.5);
    expect(fromPaise(0)).toBe(0);
    expect(fromPaise(1)).toBe(0.01);
    expect(fromPaise(100)).toBe(1);
  });

  test("round-trip conversion is accurate", () => {
    const amounts = [0, 0.01, 1, 10.5, 99.99, 1234.56, 99999.99];
    amounts.forEach((amount) => {
      expect(fromPaise(toPaise(amount))).toBe(amount);
    });
  });
});
