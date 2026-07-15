import { getDb } from './db';

export function getNextNumber(format: string, table: string, column: string): string {
  const db = getDb();
  const now = new Date();
  const yyyy = now.getFullYear().toString();
  const mm = (now.getMonth() + 1).toString().padStart(2, '0');

  // Get the current max number for this month/year
  const prefix = format.replace('{YYYY}', yyyy).replace('{MM}', mm).replace('{DD}', now.getDate().toString().padStart(2, '0'));
  const pattern = prefix.replace('{NNNN}', '%');
  
  const row = db.prepare(
    `SELECT ${column} FROM ${table} WHERE ${column} LIKE ? ORDER BY id DESC LIMIT 1`
  ).get(pattern) as any;

  let nextNum = 1;
  if (row) {
    const lastNum = parseInt(row[column].slice(-4), 10);
    if (!isNaN(lastNum)) nextNum = lastNum + 1;
  }

  return prefix.replace('{NNNN}', nextNum.toString().padStart(4, '0'));
}

export function calculateGST(amount: number, gstRate: number, isInterstate: boolean = false): { cgst: number; sgst: number; igst: number } {
  const taxAmount = (amount * gstRate) / 100;
  if (isInterstate) {
    return { cgst: 0, sgst: 0, igst: taxAmount };
  }
  return { cgst: taxAmount / 2, sgst: taxAmount / 2, igst: 0 };
}
