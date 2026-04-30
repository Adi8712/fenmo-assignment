const FenmoApp = (() => {
  const state = {
    expenses: [],
    total: 0,
    summary: {},
    filter: { category: "" },
    sort: "",
    isSubmitting: false,
    categories: [],
  };

  function init() {
    document.getElementById("expense-date").value = FenmoUtils.getTodayISO();

    document
      .getElementById("expense-form")
      .addEventListener("submit", handleFormSubmit);
    document
      .getElementById("filter-category")
      .addEventListener("change", handleFilterChange);
    document
      .getElementById("sort-order")
      .addEventListener("change", handleSortChange);
    document
      .getElementById("retry-btn")
      .addEventListener("click", fetchExpenses);

    fetchExpenses();
  }

  async function fetchExpenses() {
    FenmoComponents.showLoading();

    const { data, error } = await FenmoAPI.getExpenses({
      category: state.filter.category || undefined,
      sort: state.sort || undefined,
    });

    if (error) {
      FenmoComponents.showError(error);
      return;
    }

    state.expenses = data.expenses;
    state.total = data.total;
    state.summary = data.summary;

    if (!state.filter.category) {
      state.categories = [...new Set(data.expenses.map((e) => e.category))];
    }

    FenmoComponents.renderExpenseList(state.expenses);
    FenmoComponents.renderTotal(state.total);
    FenmoComponents.renderCount(state.expenses.length);
    FenmoComponents.renderCategoryFilter(
      state.categories,
      state.filter.category,
    );
    FenmoComponents.renderCategorySummary(state.summary);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();

    if (state.isSubmitting) return;

    clearFormErrors();

    const amountInput = document.getElementById("expense-amount");
    const categoryInput = document.getElementById("expense-category");
    const descriptionInput = document.getElementById("expense-description");
    const dateInput = document.getElementById("expense-date");

    const formData = {
      amount: parseFloat(amountInput.value),
      category: categoryInput.value.trim(),
      description: descriptionInput.value.trim(),
      date: dateInput.value,
    };

    let hasError = false;

    if (isNaN(formData.amount) || formData.amount < 0) {
      showFieldError("amount", "Please enter a valid amount (≥ 0)");
      hasError = true;
    }

    if (!formData.category) {
      showFieldError("category", "Category is required");
      hasError = true;
    }

    if (!formData.date) {
      showFieldError("date", "Date is required");
      hasError = true;
    }

    if (hasError) return;

    state.isSubmitting = true;
    FenmoComponents.setSubmitLoading(true);

    const { data, error } = await FenmoAPI.createExpense(formData);

    state.isSubmitting = false;
    FenmoComponents.setSubmitLoading(false);

    if (error) {
      FenmoComponents.showToast(error, "error");
      return;
    }

    FenmoComponents.showToast("Expense added successfully!", "success");
    resetForm();
    await fetchExpenses();
  }

  function handleFilterChange(e) {
    state.filter.category = e.target.value;
    fetchExpenses();
  }

  function handleSortChange(e) {
    state.sort = e.target.value;
    fetchExpenses();
  }

  function showFieldError(field, message) {
    const errorEl = document.getElementById(`${field}-error`);
    const inputEl = document.getElementById(`expense-${field}`);
    if (errorEl) errorEl.textContent = message;
    if (inputEl) inputEl.classList.add("has-error");
  }

  function clearFormErrors() {
    ["amount", "category", "date"].forEach((field) => {
      const errorEl = document.getElementById(`${field}-error`);
      const inputEl = document.getElementById(`expense-${field}`);
      if (errorEl) errorEl.textContent = "";
      if (inputEl) inputEl.classList.remove("has-error");
    });
  }

  function resetForm() {
    document.getElementById("expense-form").reset();
    document.getElementById("expense-date").value = FenmoUtils.getTodayISO();
    clearFormErrors();
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", FenmoApp.init);
