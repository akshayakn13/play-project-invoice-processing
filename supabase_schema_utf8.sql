-- CreateEnum
CREATE TYPE "InvoiceState" AS ENUM ('UPLOADED', 'EXTRACTING', 'EXTRACTED', 'SHEET_SYNCED', 'DUNNING_TRIGGERED', 'FAILED');

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "state" "InvoiceState" NOT NULL DEFAULT 'UPLOADED',
    "fileName" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "invoiceNo" TEXT,
    "customerName" TEXT,
    "customerPhone" TEXT,
    "totalAmount" DOUBLE PRECISION,
    "taxAmount" DOUBLE PRECISION,
    "dueDate" TIMESTAMP(3),
    "riskLevel" TEXT,
    "sheetRowId" INTEGER,
    "dunningSentAt" TIMESTAMP(3),
    "errorDetails" TEXT,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

