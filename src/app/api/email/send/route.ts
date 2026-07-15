import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    const user = requireAuth(req);
    const db = getDb();
    const { quotationId, recipientEmail, subject, body } = await req.json();

    if (!quotationId || !recipientEmail) {
      return errorResponse('Quotation ID and recipient email are required');
    }

    const quotation = db.prepare(`
      SELECT q.*, c.companyName as customerName, c.email as customerEmail
      FROM quotations q
      LEFT JOIN customers c ON q.customerId = c.id
      WHERE q.id = ?
    `).get(quotationId) as any;

    if (!quotation) return errorResponse('Quotation not found', 404);

    const settings = db.prepare('SELECT key, value FROM settings').all() as any[];
    const settingsMap: Record<string, string> = {};
    for (const s of settings) settingsMap[s.key] = s.value;

    const companyName = settingsMap.companyName || 'Marine Supply Co.';
    const emailFrom = settingsMap.email || 'info@marinesupply.com';
    const emailSubject = subject || `Quotation ${quotation.quotationNumber} from ${companyName}`;
    const emailBody = body || `Dear ${quotation.customerName || 'Customer'},\n\nPlease find attached our quotation ${quotation.quotationNumber} for your reference.\n\nTotal Amount: ${quotation.currency} ${(quotation.grandTotal || 0).toFixed(2)}\n\nThank you for your business.\n\nBest regards,\n${companyName}`;

    // In a real application, this would send an actual email using nodemailer, SendGrid, etc.
    // For now, we log to email_history table
    db.prepare(`
      INSERT INTO email_history (quotationId, recipientEmail, subject, body, status)
      VALUES (?, ?, ?, ?, 'sent')
    `).run(
      quotationId,
      recipientEmail,
      emailSubject,
      emailBody
    );

    // Log audit
    db.prepare(`
      INSERT INTO audit_log (userId, username, action, entityType, entityId, newValue, ipAddress)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      user.id, user.username, 'email_sent', 'quotation', quotationId,
      `Sent to ${recipientEmail}`, req.headers.get('x-forwarded-for') || ''
    );

    return successResponse({
      message: 'Email sent successfully',
      to: recipientEmail,
      subject: emailSubject,
      quotationNumber: quotation.quotationNumber,
    });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const quotationId = searchParams.get('quotationId');

    let query = 'SELECT * FROM email_history WHERE 1=1';
    const params: any[] = [];

    if (quotationId) {
      query += ' AND quotationId = ?';
      params.push(quotationId);
    }

    query += ' ORDER BY id DESC LIMIT 50';
    const history = db.prepare(query).all(...params);
    return successResponse(history);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
