export const formatNumberWithCommas = (num: number | string): string => {
  const n = typeof num === 'string' ? parseFloat(num) : num;
  if (isNaN(n)) return '0';
  
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 8,
  });
};

export const parseNumberFromFormatted = (str: string): number => {
  const cleaned = str.replace(/,/g, '');
  return parseFloat(cleaned) || 0;
};

export const formatInputValue = (value: number | string): string => {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(n) || n === 0) return '';
  return n.toString();
};

/**
 * Subscript digits for zero count display
 */
const SUBSCRIPT_DIGITS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
};

/**
 * Format a number to subscript notation for leading zeros
 * e.g., 0.0000022426 → 0.0₅22426
 *
 * @param num - The number to format
 * @param significantDigits - Number of significant digits to show (default: 4)
 * @returns Formatted string with subscript zeros
 */
export const formatPriceWithSubscript = (
  num: number | string,
  significantDigits: number = 4
): string => {
  const n = typeof num === 'string' ? parseFloat(num) : num;

  if (isNaN(n) || n === 0) return '0';
  if (n < 0) return '-' + formatPriceWithSubscript(-n, significantDigits);

  // For numbers >= 0.01, use regular formatting
  if (n >= 0.01) {
    // Format large numbers with commas
    if (n >= 1000) {
      return n.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    // Format medium numbers
    if (n >= 1) {
      return n.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      });
    }
    // Format small but not tiny numbers (0.01 to 1)
    return n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    });
  }

  // For very small numbers, use subscript notation
  // Convert to string to count leading zeros after decimal
  const str = n.toFixed(20); // High precision to capture all digits
  const match = str.match(/^0\.(0+)([1-9]\d*)/);

  if (!match) {
    // Fallback for edge cases
    return n.toExponential(significantDigits - 1);
  }

  const zeroCount = match[1].length;
  const significantPart = match[2];

  // Only use subscript notation if there are 4+ leading zeros
  if (zeroCount < 4) {
    return n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: Math.min(zeroCount + significantDigits, 10),
    });
  }

  // Convert zero count to subscript
  const subscriptZeros = zeroCount.toString().split('').map(d => SUBSCRIPT_DIGITS[d]).join('');

  // Take significant digits
  const displayDigits = significantPart.slice(0, significantDigits);

  return `0.0${subscriptZeros}${displayDigits}`;
};

/**
 * Format price with currency symbol and subscript notation
 * e.g., 0.0000022426 → $0.0₅22426
 */
export const formatCurrencyWithSubscript = (
  num: number | string,
  currency: string = '$',
  significantDigits: number = 4
): string => {
  return `${currency}${formatPriceWithSubscript(num, significantDigits)}`;
};