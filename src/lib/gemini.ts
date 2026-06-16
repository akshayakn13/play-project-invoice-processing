import { GoogleGenAI, Type, Schema } from '@google/genai';

// Initialize the Gemini client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Define the expected output schema using the GenAI SDK's Type enum
const invoiceSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    invoice_no: {
      type: Type.STRING,
      description: "The unique invoice number.",
    },
    customer_name: {
      type: Type.STRING,
      description: "The name of the customer or company being billed.",
    },
    customer_phone: {
      type: Type.STRING,
      description: "The phone number of the customer if available. Format as international string if possible.",
    },
    total_amount: {
      type: Type.NUMBER,
      description: "The total amount due on the invoice as a floating point number.",
    },
    tax_amount: {
      type: Type.NUMBER,
      description: "The total tax amount on the invoice as a floating point number.",
    },
    due_date: {
      type: Type.STRING,
      description: "The due date of the invoice in ISO 8601 format (YYYY-MM-DD).",
    },
    risk_level: {
      type: Type.STRING,
      description: "The risk level of the invoice. Should be 'LOW', 'MEDIUM', or 'HIGH' based on the amount, due date, and terms.",
    },
    payment_status: {
      type: Type.STRING,
      description: "Whether the invoice is 'Paid' or 'Unpaid' based on the balance due or payment terms.",
    },
  },
  required: ["invoice_no", "total_amount", "tax_amount", "risk_level"],
};

export interface ExtractedInvoiceData {
  invoice_no: string;
  customer_name?: string;
  customer_phone?: string;
  total_amount: number;
  tax_amount: number;
  due_date?: string;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH';
  payment_status?: 'Paid' | 'Unpaid';
}

/**
 * Extracts structured data from an invoice PDF or Image.
 * We pass the file as base64 to Gemini.
 */
export async function extractInvoiceData(base64Data: string, mimeType: string): Promise<ExtractedInvoiceData> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType,
              },
            },
            {
              text: "Extract the following details from this invoice. Return exactly according to the schema.",
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: invoiceSchema,
      },
    });

    if (!response.text) {
      throw new Error("No text returned from Gemini");
    }

    const data = JSON.parse(response.text) as ExtractedInvoiceData;
    return data;
  } catch (error) {
    console.error("Error extracting invoice data with Gemini:", error);
    throw error;
  }
}
