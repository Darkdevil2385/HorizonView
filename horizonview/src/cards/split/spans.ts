import { SPANS as DAYS, type Span as Day } from '../energy/money';

export type Span = 'now' | Day;
export const SPANS: [Span, string][] = [['now', 'Jetzt'], ...DAYS];
