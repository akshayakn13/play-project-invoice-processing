import twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromWhatsAppNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886'; // Default sandbox number

// Initialize Twilio client only if credentials are provided
const client = accountSid && authToken ? twilio(accountSid, authToken) : null;

/**
 * Sends a payment reminder WhatsApp message using Twilio Sandbox.
 * Note: In sandbox mode, the customer MUST have opted in by sending "join <keyword>" to the sandbox number.
 * We must use pre-approved templates or the message will fail if sent outside the 24-hour window.
 */
export async function sendDunningMessage(toPhoneNumber: string, invoiceNo: string, amount: number) {
  if (!client) {
    console.warn("Twilio credentials not found. Skipping WhatsApp notification.");
    return;
  }

  // Ensure the phone number is cleaned of hyphens and spaces
  const cleanPhone = toPhoneNumber.replace(/[^\d+]/g, '');
  const formattedTo = cleanPhone.startsWith('whatsapp:') 
    ? cleanPhone 
    : `whatsapp:${cleanPhone.startsWith('+') ? cleanPhone : '+' + cleanPhone}`;

  try {
    // We construct a message that fits a typical Twilio sandbox template for notifications
    // e.g., "Your appointment is coming up on {{1}} at {{2}}"
    // For invoices, let's use a standard template. Note: Actual template text must exactly match what's approved in Twilio.
    // For sandbox, simple freeform text usually works if the user is in the 24h session.
    
    const message = await client.messages.create({
      from: fromWhatsAppNumber,
      to: formattedTo,
      body: `Hi! This is a reminder that invoice ${invoiceNo} for $${amount.toFixed(2)} is currently unpaid. Please arrange payment at your earliest convenience.`,
    });

    console.log(`WhatsApp message sent successfully to ${formattedTo}. SID: ${message.sid}`);
    return message;
  } catch (error: any) {
    // Handle specific Twilio Sandbox constraints gracefully
    if (error.code === 63015 || error.message.includes('freeform')) {
      console.error(`Twilio Error: Recipient ${formattedTo} has not opted into the sandbox or the 24h window closed. They must send "join <keyword>" to ${fromWhatsAppNumber}.`);
    } else {
      console.error(`Failed to send WhatsApp message to ${formattedTo}:`, error);
    }
    throw error;
  }
}
