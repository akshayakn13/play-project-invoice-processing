import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { supabaseAdmin } from '@/lib/supabase';
import { inngest } from '@/lib/inngest/client';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const fileBuffer = await file.arrayBuffer();
    const fileExtension = file.name.split('.').pop();
    const uniqueFileName = `${uuidv4()}.${fileExtension}`;
    
    const bucketName = 'invoices'; // Ensure this bucket exists in your Supabase project

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from(bucketName)
      .upload(uniqueFileName, fileBuffer, {
        contentType: file.type,
      });

    if (uploadError) {
      console.error("Supabase upload error:", uploadError);
      return NextResponse.json({ error: 'Failed to upload file to storage' }, { status: 500 });
    }

    // Get public URL
    const { data: { publicUrl } } = supabaseAdmin.storage
      .from(bucketName)
      .getPublicUrl(uniqueFileName);

    // Create DB record
    const invoiceRecord = await prisma.invoice.create({
      data: {
        fileName: file.name,
        fileUrl: publicUrl,
        state: 'UPLOADED',
      },
    });

    // Trigger Inngest Event
    await inngest.send({
      name: 'invoice.uploaded',
      data: {
        invoiceId: invoiceRecord.id,
        fileUrl: publicUrl,
      },
    });

    // Return 202 Accepted quickly
    return NextResponse.json({ 
      message: 'Invoice received and processing started',
      invoiceId: invoiceRecord.id 
    }, { status: 202 });

  } catch (error: any) {
    console.error("API /api/invoices error:", error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
