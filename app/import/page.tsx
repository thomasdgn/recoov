"use client";

import { useState, useTransition } from "react";
import {
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCents, formatIsoDate } from "@/lib/format";
import {
  previewImport,
  commitImport,
  type PreviewResponse,
  type CommitResponse,
} from "./actions";
import { EXPECTED_HEADERS, type ImportPreview, type ImportResult } from "@/services/import/types";

export default function ImportPage() {
  const [filename, setFilename] = useState<string>("");
  const [csvText, setCsvText] = useState<string>("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPreviewing, startPreview] = useTransition();
  const [isCommitting, startCommit] = useTransition();

  function reset() {
    setPreview(null);
    setResult(null);
    setError(null);
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    reset();
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    setFilename(file.name);
    setCsvText(text);

    startPreview(async () => {
      const res: PreviewResponse = await previewImport(text);
      if (res.ok) setPreview(res.preview);
      else setError(res.error);
    });
  }

  function handleConfirm() {
    setError(null);
    startCommit(async () => {
      const res: CommitResponse = await commitImport(csvText, filename);
      if (res.ok) {
        setResult(res.result);
        setPreview(null);
      } else {
        setError(res.error);
      }
    });
  }

  const canImport =
    preview !== null &&
    preview.validRows > 0 &&
    preview.missingHeaders.length === 0 &&
    !isCommitting;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Import de factures</h1>
        <p className="text-muted-foreground text-sm">
          Importez votre encours clients au format CSV. Aucune donnée n&apos;est enregistrée
          tant que vous n&apos;avez pas confirmé l&apos;import.
        </p>
      </header>

      {/* Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="size-4" /> Fichier CSV
          </CardTitle>
          <CardDescription>
            Colonnes attendues :{" "}
            <code className="text-xs">{EXPECTED_HEADERS.join(", ")}</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="csv">Sélectionner un fichier</Label>
          <Input
            id="csv"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFile}
            disabled={isPreviewing || isCommitting}
          />
          {filename && (
            <p className="text-muted-foreground text-xs">
              Fichier sélectionné : <span className="font-medium">{filename}</span>
            </p>
          )}
          {isPreviewing && (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" /> Analyse du fichier…
            </p>
          )}
        </CardContent>
      </Card>

      {/* Erreur globale */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Erreur</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Résultat d'import */}
      {result && (
        <Alert>
          <CheckCircle2 className="size-4" />
          <AlertTitle>Import terminé</AlertTitle>
          <AlertDescription>
            <div className="space-y-1">
              <p>
                {result.importedRows} facture(s) importée(s), {result.debtorsCreated} débiteur(s)
                créé(s), {result.errorRows} ligne(s) ignorée(s). Statut :{" "}
                <Badge variant="secondary">{result.status}</Badge>
              </p>
              {result.errors.length > 0 && (
                <ul className="text-muted-foreground mt-2 list-disc pl-5 text-xs">
                  {result.errors.map((e, i) => (
                    <li key={i}>
                      Ligne {e.line}
                      {e.field ? ` · ${e.field}` : ""} : {e.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Prévisualisation */}
      {preview && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Prévisualisation</CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{preview.totalRows} ligne(s)</Badge>
              <Badge className="bg-emerald-600">{preview.validRows} valide(s)</Badge>
              {preview.errorRows > 0 && (
                <Badge variant="destructive">{preview.errorRows} en erreur</Badge>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {preview.missingHeaders.length > 0 && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertTitle>En-têtes obligatoires manquants</AlertTitle>
                <AlertDescription>
                  {preview.missingHeaders.join(", ")} — l&apos;import est impossible tant que ces
                  colonnes sont absentes.
                </AlertDescription>
              </Alert>
            )}
            {preview.unknownHeaders.length > 0 && (
              <p className="text-muted-foreground text-xs">
                Colonnes ignorées : {preview.unknownHeaders.join(", ")}
              </p>
            )}

            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Débiteur</TableHead>
                    <TableHead>Facture</TableHead>
                    <TableHead className="text-right">Montant</TableHead>
                    <TableHead>Échéance</TableHead>
                    <TableHead>Sensible</TableHead>
                    <TableHead>État</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.rows.map((r) => (
                    <TableRow key={r.line} className={r.status === "error" ? "bg-destructive/5" : undefined}>
                      <TableCell className="text-muted-foreground">{r.line}</TableCell>
                      <TableCell>{r.data?.debtorName ?? r.raw.debtor_name ?? "—"}</TableCell>
                      <TableCell>{r.data?.invoiceNumber ?? r.raw.invoice_number ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.data
                          ? formatCents(r.data.amountCents, r.data.currency)
                          : (r.raw.invoice_amount ?? "—")}
                      </TableCell>
                      <TableCell>
                        {r.data ? formatIsoDate(r.data.dueDate) : (r.raw.invoice_due_date ?? "—")}
                      </TableCell>
                      <TableCell>
                        {r.data?.isSensitive ? <Badge variant="outline">Sensible</Badge> : "—"}
                      </TableCell>
                      <TableCell>
                        {r.status === "valid" ? (
                          <Badge className="bg-emerald-600">Valide</Badge>
                        ) : (
                          <div className="space-y-0.5">
                            <Badge variant="destructive">Erreur</Badge>
                            <ul className="text-destructive list-disc pl-4 text-xs">
                              {r.errors.map((e, i) => (
                                <li key={i}>
                                  {e.field ? `${e.field} : ` : ""}
                                  {e.message}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button
              onClick={handleConfirm}
              disabled={!canImport}
            >
              {isCommitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Import en cours…
                </>
              ) : (
                <>
                  <Upload className="size-4" /> Confirmer l&apos;import ({preview.validRows})
                </>
              )}
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
