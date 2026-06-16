"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UploadCloud, RefreshCw, AlertCircle, CheckCircle2, Clock } from "lucide-react";

type InvoiceState = 'UPLOADED' | 'EXTRACTING' | 'EXTRACTED' | 'SHEET_SYNCED' | 'DUNNING_TRIGGERED' | 'FAILED';

interface Invoice {
  id: string;
  createdAt: string;
  state: InvoiceState;
  fileName: string;
  invoiceNo?: string;
  customerName?: string;
  totalAmount?: number;
  riskLevel?: string;
  errorDetails?: string;
}

export default function Dashboard() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);

  const fetchInvoices = async () => {
    try {
      const res = await fetch("/api/invoices/list");
      if (res.ok) {
        const data = await res.json();
        setInvoices(data);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load invoices.");
    } finally {
      setLoadingInvoices(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
    // Poll every 5 seconds for updates
    const interval = setInterval(fetchInvoices, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        body: formData,
      });

      if (res.status === 202) {
        toast.success("Invoice uploaded! Processing in background.");
        setFile(null);
        // Reset file input
        const fileInput = document.getElementById("invoice-upload") as HTMLInputElement;
        if (fileInput) fileInput.value = "";
        fetchInvoices();
      } else {
        const errorData = await res.json();
        toast.error(errorData.error || "Upload failed");
      }
    } catch (err) {
      toast.error("Network error during upload");
    } finally {
      setUploading(false);
    }
  };

  const getStateBadge = (state: InvoiceState) => {
    switch (state) {
      case 'UPLOADED':
      case 'EXTRACTING':
      case 'EXTRACTED':
        return <Badge variant="secondary" className="flex gap-1"><Clock className="w-3 h-3" /> Processing</Badge>;
      case 'SHEET_SYNCED':
        return <Badge variant="outline" className="flex gap-1 text-blue-600"><RefreshCw className="w-3 h-3" /> Synced</Badge>;
      case 'DUNNING_TRIGGERED':
        return <Badge variant="default" className="flex gap-1 bg-green-600 hover:bg-green-700"><CheckCircle2 className="w-3 h-3" /> Dunning Sent</Badge>;
      case 'FAILED':
        return <Badge variant="destructive" className="flex gap-1"><AlertCircle className="w-3 h-3" /> Failed</Badge>;
      default:
        return <Badge variant="outline">{state}</Badge>;
    }
  };

  return (
    <div className="container mx-auto p-8 max-w-6xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Invoice Processing Pipeline</h1>
        <p className="text-muted-foreground mt-2">
          Automated extraction, syncing, and dunning using AI.
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        {/* Upload Card */}
        <Card className="col-span-1 border-dashed border-2">
          <CardHeader>
            <CardTitle>Upload Invoice</CardTitle>
            <CardDescription>Upload a PDF or image invoice to start the pipeline.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid w-full max-w-sm items-center gap-1.5">
              <Label htmlFor="invoice-upload">File</Label>
              <Input id="invoice-upload" type="file" accept=".pdf,image/*" onChange={handleFileChange} disabled={uploading} />
            </div>
            <Button className="w-full" onClick={handleUpload} disabled={!file || uploading}>
              {uploading ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <UploadCloud className="mr-2 h-4 w-4" />
                  Process Invoice
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Queue Card */}
        <Card className="col-span-1 md:col-span-2">
          <CardHeader>
            <CardTitle>Processing Queue</CardTitle>
            <CardDescription>Live status of your uploaded invoices.</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingInvoices ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : invoices.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No invoices in the queue yet.
              </div>
            ) : (
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>File</TableHead>
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((invoice) => (
                      <TableRow key={invoice.id}>
                        <TableCell className="font-medium truncate max-w-[150px]" title={invoice.fileName}>
                          {invoice.fileName}
                        </TableCell>
                        <TableCell>{invoice.invoiceNo || "-"}</TableCell>
                        <TableCell>{invoice.customerName || "-"}</TableCell>
                        <TableCell>
                          {invoice.totalAmount ? `$${invoice.totalAmount.toFixed(2)}` : "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStateBadge(invoice.state)}
                            {invoice.state === 'FAILED' && invoice.errorDetails && (
                              <span className="text-xs text-red-500 truncate max-w-[100px]" title={invoice.errorDetails}>
                                {invoice.errorDetails}
                              </span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
