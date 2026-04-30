const FenmoUtils = (() => {
  function formatCurrency(amount) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }

  function formatDate(dateStr) {
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function generateUUID() {
    return crypto.randomUUID();
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  const CATEGORY_COLORS = [
    "#8B5CF6",
    "#3B82F6",
    "#10B981",
    "#F59E0B",
    "#EF4444",
    "#EC4899",
    "#06B6D4",
    "#84CC16",
    "#F97316",
    "#6366F1",
  ];

  const assignedColors = {};
  let colorIndex = 0;

  function getCategoryColor(category) {
    if (!assignedColors[category]) {
      assignedColors[category] =
        CATEGORY_COLORS[colorIndex % CATEGORY_COLORS.length];
      colorIndex++;
    }
    return assignedColors[category];
  }

  return {
    formatCurrency,
    formatDate,
    generateUUID,
    getTodayISO,
    debounce,
    getCategoryColor,
  };
})();
