import { google } from 'googleapis';

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

function getAuthClient() {
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !process.env.GOOGLE_PRIVATE_KEY) {
    throw new Error("Missing Google Service Account credentials in environment variables");
  }

  return new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    },
    scopes: SCOPES,
  });
}

/**
 * Syncs extracted invoice data to a specified Google Sheet.
 * Ensures idempotent updates by checking if the invoice_no already exists.
 */
export async function syncToGoogleSheets(
  spreadsheetId: string, 
  invoiceData: {
    invoiceNo: string;
    customerName: string;
    totalAmount: number;
    taxAmount: number;
    riskLevel: string;
    dueDate: string;
    paymentStatus?: string;
  }
) {
  const auth = getAuthClient();
  const sheets = google.sheets({ version: 'v4', auth });
  const range = 'Sheet1!A:H'; // Adjust depending on your sheet structure: [InvoiceNo, Customer, Total, Tax, Risk, DueDate, PaymentStatus, ReminderSent]

  try {
    // 1. Fetch existing rows to enforce idempotency
    const getRes = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range,
    });
    
    const rows = getRes.data.values || [];
    
    // Check if the invoice number is already in the sheet (assuming column 0 is InvoiceNo)
    const existingRowIndex = rows.findIndex(row => row[0] === invoiceData.invoiceNo);

    if (existingRowIndex !== -1) {
      console.log(`Invoice ${invoiceData.invoiceNo} already exists in sheet. Skipping append.`);
      return { status: 'already_exists', rowId: existingRowIndex + 1 };
    }

    // 2. Append new row
    // Note: We clean/format amounts just in case, though they should be floats already
    const newRow = [
      invoiceData.invoiceNo,
      invoiceData.customerName || "N/A",
      invoiceData.totalAmount,
      invoiceData.taxAmount,
      invoiceData.riskLevel,
      invoiceData.dueDate || "N/A",
      invoiceData.paymentStatus || "Unpaid", // Default to Unpaid if empty
      "No" // Default ReminderSent to No
    ];

    const appendRes = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [newRow],
      },
    });

    console.log(`Successfully synced invoice ${invoiceData.invoiceNo} to Google Sheets.`);
    
    // Attempt to extract the updated row number from the response range, e.g., "Sheet1!A10:F10"
    const updatedRange = appendRes.data.updates?.updatedRange || "";
    const match = updatedRange.match(/[0-9]+$/);
    const rowId = match ? parseInt(match[0], 10) : null;

    return { status: 'synced', rowId };
  } catch (error: any) {
    console.error("Error syncing to Google Sheets:", error);
    throw error;
  }
}

/**
 * Updates the 'Reminder Sent' column (H) to 'Yes' for a specific row.
 */
export async function markReminderSent(spreadsheetId: string, rowId: number) {
  const auth = getAuthClient();
  const sheets = google.sheets({ version: 'v4', auth });
  // RowId is 1-indexed. Column H is index 7 (A=0, B=1... H=7). But in A1 notation it's just H{rowId}
  const range = `Sheet1!H${rowId}`;

  try {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [["Yes"]],
      },
    });
    console.log(`Successfully updated Reminder Sent to 'Yes' for row ${rowId}.`);
  } catch (error: any) {
    console.error(`Error updating reminder status for row ${rowId}:`, error);
    throw error;
  }
}

