function toPaise(rupees) {
  return Math.round(rupees * 100);
}

function fromPaise(paise) {
  return paise / 100;
}

module.exports = { toPaise, fromPaise };
