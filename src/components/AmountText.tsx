import React from 'react';
import { Text, TextStyle } from 'react-native';
import type { Currency } from '../db/types';

interface Props {
  amount: number;
  currency?: Currency;
  style?: TextStyle | TextStyle[];
  showSymbol?: boolean;
  fractionDigits?: number;
}

export function formatAmount(
  amount: number,
  currency: Currency = 'TRY',
  fractionDigits?: number,
): string {
  try {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency,
      minimumFractionDigits: fractionDigits ?? (Number.isInteger(amount) ? 0 : 2),
      maximumFractionDigits: fractionDigits ?? 2,
    }).format(amount);
  } catch {
    const symbol = currency === 'TRY' ? '₺' : currency === 'USD' ? '$' : '€';
    return `${amount.toFixed(2)} ${symbol}`;
  }
}

export function AmountText({ amount, currency = 'TRY', style, fractionDigits }: Props) {
  return <Text style={style}>{formatAmount(amount, currency, fractionDigits)}</Text>;
}
