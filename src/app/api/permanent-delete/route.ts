import { NextRequest } from 'next/server';
import { requireAuth, verifyToken } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';
import bcrypt from 'bcryptjs';

export async function POST(req: NextRequest) {
  try {
    const user = requireAuth(req);
    const db = getDb();

    // Only admins can permanently delete
    if (user.role !== 'admin') {
      return errorResponse('Only administrators can permanently delete records');
    }

    const body = await req.json();
    const { entityType, entityId, password, confirmation } = body;

    if (!entityType || !entityId) {
      return errorResponse('Entity type and ID are required');
    }

    if (confirmation !== 'DELETE') {
      return errorResponse('Please type DELETE to confirm permanent deletion');
    }

    // Verify admin password
    const adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as any;
    if (!adminUser) return errorResponse('Admin user not found');

    const validPassword = bcrypt.compareSync(password, adminUser.password);
    if (!validPassword) {
      return errorResponse('Invalid administrator password');
    }

    // Get the record name and related records count before deletion
    let recordName = '';
    let relatedCount = 0;
    let relatedDetails: string[] = [];

    switch (entityType) {
      case 'customer': {
        const customer = db.prepare('SELECT companyName FROM customers WHERE id = ?').get(entityId) as any;
        if (!customer) return errorResponse('Customer not found');
        recordName = customer.companyName;

        // Count related quotations
        const quotations = db.prepare('SELECT id, quotationNumber FROM quotations WHERE customerId = ?').all(entityId) as any[];
        relatedCount += quotations.length;
        quotations.forEach((q: any) => relatedDetails.push(`Quotation ${q.quotationNumber}`));

        // Count related invoices
        const invoices = db.prepare('SELECT id, invoiceNumber FROM invoices WHERE customerId = ?').all(entityId) as any[];
        relatedCount += invoices.length;
        invoices.forEach((inv: any) => relatedDetails.push(`Invoice ${inv.invoiceNumber}`));

        // Update quotations and invoices to remove customer reference
        db.prepare('UPDATE quotations SET customerId = NULL WHERE customerId = ?').run(entityId);
        db.prepare('UPDATE invoices SET customerId = NULL WHERE customerId = ?').run(entityId);

        // Delete the customer
        db.prepare('DELETE FROM customers WHERE id = ?').run(entityId);
        break;
      }

      case 'vessel': {
        const vessel = db.prepare('SELECT vesselName FROM vessels WHERE id = ?').get(entityId) as any;
        if (!vessel) return errorResponse('Vessel not found');
        recordName = vessel.vesselName;

        // Count related quotations
        const quotations = db.prepare('SELECT id, quotationNumber FROM quotations WHERE vesselId = ?').all(entityId) as any[];
        relatedCount += quotations.length;
        quotations.forEach((q: any) => relatedDetails.push(`Quotation ${q.quotationNumber}`));

        // Count related invoices
        const invoices = db.prepare('SELECT id, invoiceNumber FROM invoices WHERE vesselId = ?').all(entityId) as any[];
        relatedCount += invoices.length;
        invoices.forEach((inv: any) => relatedDetails.push(`Invoice ${inv.invoiceNumber}`));

        // Update quotations and invoices to remove vessel reference
        db.prepare('UPDATE quotations SET vesselId = NULL WHERE vesselId = ?').run(entityId);
        db.prepare('UPDATE invoices SET vesselId = NULL WHERE vesselId = ?').run(entityId);

        // Delete the vessel
        db.prepare('DELETE FROM vessels WHERE id = ?').run(entityId);
        break;
      }

      case 'product': {
        const product = db.prepare('SELECT name FROM products WHERE id = ?').get(entityId) as any;
        if (!product) return errorResponse('Product not found');
        recordName = product.name;

        // Count related quotation items
        const qItems = db.prepare('SELECT COUNT(*) as count FROM quotation_items WHERE productId = ?').get(entityId) as any;
        relatedCount += qItems.count;

        // Count related invoice items
        const iItems = db.prepare('SELECT COUNT(*) as count FROM invoice_items WHERE productId = ?').get(entityId) as any;
        relatedCount += iItems.count;

        // Set productId to NULL in related records
        db.prepare('UPDATE quotation_items SET productId = NULL WHERE productId = ?').run(entityId);
        db.prepare('UPDATE invoice_items SET productId = NULL WHERE productId = ?').run(entityId);

        // Delete the product
        db.prepare('DELETE FROM products WHERE id = ?').run(entityId);
        break;
      }

      case 'supplier': {
        const supplier = db.prepare('SELECT companyName FROM suppliers WHERE id = ?').get(entityId) as any;
        if (!supplier) return errorResponse('Supplier not found');
        recordName = supplier.companyName;

        // Check for related purchase orders (future)
        const poCount = db.prepare('SELECT COUNT(*) as count FROM purchase_orders WHERE supplierId = ?').get(entityId) as any;
        relatedCount += poCount.count;

        db.prepare('UPDATE purchase_orders SET supplierId = NULL WHERE supplierId = ?').run(entityId);

        // Delete the supplier
        db.prepare('DELETE FROM suppliers WHERE id = ?').run(entityId);
        break;
      }

      case 'quotation': {
        const quotation = db.prepare('SELECT quotationNumber FROM quotations WHERE id = ?').get(entityId) as any;
        if (!quotation) return errorResponse('Quotation not found');
        recordName = quotation.quotationNumber;

        // Count related invoices
        const invoices = db.prepare('SELECT id, invoiceNumber FROM invoices WHERE quotationId = ?').all(entityId) as any[];
        relatedCount += invoices.length;
        invoices.forEach((inv: any) => relatedDetails.push(`Invoice ${inv.invoiceNumber}`));

        // Update invoices to remove quotation reference
        db.prepare('UPDATE invoices SET quotationId = NULL WHERE quotationId = ?').run(entityId);

        // Delete related items and charges (CASCADE handles this, but be explicit)
        db.prepare('DELETE FROM quotation_items WHERE quotationId = ?').run(entityId);
        db.prepare('DELETE FROM quotation_additional_charges WHERE quotationId = ?').run(entityId);
        db.prepare('DELETE FROM quotation_revisions WHERE originalQuotationId = ?').run(entityId);
        db.prepare('DELETE FROM rfq_imports WHERE quotationId = ?').run(entityId);

        // Delete the quotation
        db.prepare('DELETE FROM quotations WHERE id = ?').run(entityId);
        break;
      }

      case 'invoice': {
        const invoice = db.prepare('SELECT invoiceNumber FROM invoices WHERE id = ?').get(entityId) as any;
        if (!invoice) return errorResponse('Invoice not found');
        recordName = invoice.invoiceNumber;

        // Delete related items
        db.prepare('DELETE FROM invoice_items WHERE invoiceId = ?').run(entityId);
        db.prepare('DELETE FROM invoice_additional_charges WHERE invoiceId = ?').run(entityId);

        // Delete the invoice
        db.prepare('DELETE FROM invoices WHERE id = ?').run(entityId);
        break;
      }

      case 'rfq': {
        const rfq = db.prepare('SELECT fileName FROM rfq_imports WHERE id = ?').get(entityId) as any;
        if (!rfq) return errorResponse('RFQ import not found');
        recordName = rfq.fileName;

        // Delete the RFQ import record
        db.prepare('DELETE FROM rfq_imports WHERE id = ?').run(entityId);
        break;
      }

      default:
        return errorResponse(`Unknown entity type: ${entityType}`);
    }

    // Log the audit
    const auditAction = `Permanently deleted ${entityType}`;
    const auditDetails = JSON.stringify({
      recordName,
      relatedRecordsDeleted: relatedCount,
      relatedDetails
    });

    db.prepare(`
      INSERT INTO audit_log (userId, username, action, entityType, entityId, oldValue, newValue)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      user.id,
      user.username,
      auditAction,
      entityType,
      entityId,
      auditDetails,
      null
    );

    return successResponse({
      message: `${entityType} "${recordName}" permanently deleted`,
      recordName,
      relatedRecordsDeleted: relatedCount,
      relatedDetails
    });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
