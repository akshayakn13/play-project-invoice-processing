import { inngest } from "./client";
import { PrismaClient } from "@prisma/client";
import { extractInvoiceData } from "../gemini";
import { syncToGoogleSheets, markReminderSent } from "../google-sheets";
import { sendDunningMessage } from "../twilio";

const prisma = new PrismaClient();

export const processInvoice = inngest.createFunction(
  { 
    id: "process-invoice",
    triggers: [{ event: "invoice.uploaded" }]
  },
  async ({ event, step }) => {
    const { invoiceId, fileUrl } = event.data;

    try {
      // Step 1: Mark as EXTRACTING
      await step.run("update-status-extracting", async () => {
        return await prisma.invoice.update({
          where: { id: invoiceId },
          data: { state: "EXTRACTING" },
        });
      });

      // Step 2: Download the file and extract data using Gemini
      const extractedData = await step.run("extract-data-gemini", async () => {
        // Fetch the file from the public Supabase URL
        const response = await fetch(fileUrl);
        if (!response.ok) {
          throw new Error(`Failed to fetch file from Supabase: ${response.statusText}`);
        }
        
        const arrayBuffer = await response.arrayBuffer();
        const base64Data = Buffer.from(arrayBuffer).toString("base64");
        
        // Since we don't strictly know if it's a PDF or an Image here, 
        // we'll default to application/pdf but could infer from URL extension
        const mimeType = fileUrl.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg';
        
        const data = await extractInvoiceData(base64Data, mimeType);
        
        // Update database with extracted data
        await prisma.invoice.update({
          where: { id: invoiceId },
          data: {
            state: "EXTRACTED",
            invoiceNo: data.invoice_no,
            customerName: data.customer_name,
            customerPhone: data.customer_phone,
            totalAmount: data.total_amount,
            taxAmount: data.tax_amount,
            dueDate: data.due_date ? new Date(data.due_date) : null,
            riskLevel: data.risk_level,
          },
        });

        return data;
      });

      // Step 3: Sync to Google Sheets
      const sheetResult = await step.run("sync-to-google-sheets", async () => {
        if (!process.env.GOOGLE_SPREADSHEET_ID) {
          console.warn("No GOOGLE_SPREADSHEET_ID provided, skipping sync");
          return null;
        }

        const result = await syncToGoogleSheets(process.env.GOOGLE_SPREADSHEET_ID, {
          invoiceNo: extractedData.invoice_no,
          customerName: extractedData.customer_name || "Unknown",
          totalAmount: extractedData.total_amount,
          taxAmount: extractedData.tax_amount,
          riskLevel: extractedData.risk_level,
          dueDate: extractedData.due_date || "Unknown",
          paymentStatus: extractedData.payment_status || "Unpaid",
        });

        await prisma.invoice.update({
          where: { id: invoiceId },
          data: {
            state: "SHEET_SYNCED",
            sheetRowId: result.rowId,
          },
        });

        return result;
      });

      // Step 4: Dunning Trigger
      // Only send if phone exists AND payment status is 'Unpaid' or empty
      const isUnpaid = !extractedData.payment_status || extractedData.payment_status === 'Unpaid';
      
      if (extractedData.customer_phone && isUnpaid) {
        await step.run("trigger-dunning-whatsapp", async () => {
          await sendDunningMessage(
            extractedData.customer_phone!,
            extractedData.invoice_no,
            extractedData.total_amount
          );

          await prisma.invoice.update({
            where: { id: invoiceId },
            data: {
              state: "DUNNING_TRIGGERED",
              dunningSentAt: new Date(),
            },
          });
        });

        // Step 5: Update Google Sheet with Reminder Sent = Yes
        if (sheetResult && sheetResult.rowId) {
          await step.run("update-sheet-reminder-status", async () => {
            if (process.env.GOOGLE_SPREADSHEET_ID) {
              await markReminderSent(process.env.GOOGLE_SPREADSHEET_ID, sheetResult.rowId);
            }
          });
        }
      } else if (extractedData.customer_phone && !isUnpaid) {
        console.log(`Invoice ${extractedData.invoice_no} is Paid. Skipping dunning message.`);
      }

      return { success: true, invoiceId };
    } catch (error: any) {
      // Handle failure
      await step.run("mark-failed", async () => {
        await prisma.invoice.update({
          where: { id: invoiceId },
          data: {
            state: "FAILED",
            errorDetails: error.message || "Unknown error occurred",
          },
        });
      });
      throw error;
    }
  }
);
