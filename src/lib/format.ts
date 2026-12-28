export const formatRupees = (value: number) =>
  `₹${value.toLocaleString("en-IN")}`;

export const formatLakh = (value: number) =>
  `₹${(value / 100000).toFixed(1)}L`;