import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const invoices = await prisma.invoice.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50, // Limit to recent 50 for performance
    });

    return NextResponse.json(invoices);
  } catch (error: any) {
    console.error("API /api/invoices/list error:", error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
