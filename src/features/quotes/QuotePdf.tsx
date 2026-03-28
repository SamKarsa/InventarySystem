import { Document, Page, Text, View, Image, StyleSheet, pdf } from "@react-pdf/renderer";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import type { Quote } from "../../models/quote";
import { calcItemsSubtotal, calcTotal } from "../../models/quoteCalc";
import logoUrl from "../../assets/Logo.jpeg";

const MXN = (amount: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);

function formatDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" });
}

const s = StyleSheet.create({
  page: { fontFamily: "Helvetica", fontSize: 10, color: "#1c1917", padding: 40, backgroundColor: "#ffffff" },

  // Header
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 28 },
  logo: { width: 80, height: 80, objectFit: "contain" },
  businessName: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#1c1917", textAlign: "right" },
  quoteLabel: { fontSize: 10, color: "#78716c", textAlign: "right", marginTop: 2 },
  quoteNumber: { fontSize: 13, fontFamily: "Helvetica-Bold", color: "#d97706", textAlign: "right", marginTop: 1 },

  divider: { borderBottomWidth: 1, borderBottomColor: "#e7e5e4", marginBottom: 20 },

  // Client info
  sectionTitle: { fontSize: 8, fontFamily: "Helvetica-Bold", color: "#78716c", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 },
  clientGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 20 },
  clientField: { width: "47%" },
  clientFieldFull: { width: "100%" },
  fieldLabel: { fontSize: 8, color: "#a8a29e", marginBottom: 2 },
  fieldValue: { fontSize: 10, color: "#1c1917" },

  // Distributions table
  tableHeader: { flexDirection: "row", backgroundColor: "#fafaf9", paddingVertical: 6, paddingHorizontal: 10, borderRadius: 4, marginBottom: 4 },
  tableHeaderText: { fontSize: 8, fontFamily: "Helvetica-Bold", color: "#78716c", textTransform: "uppercase", letterSpacing: 0.5 },
  tableRow: { flexDirection: "row", paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: "#f5f5f4" },
  colDist: { flex: 1 },
  colAmount: { width: 100, textAlign: "right" },
  distName: { fontSize: 10, color: "#1c1917" },
  distAmount: { fontSize: 10, color: "#1c1917", textAlign: "right" },

  // Totals
  totalsBox: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#e7e5e4" },
  totalRow: { flexDirection: "row", justifyContent: "flex-end", marginBottom: 5 },
  totalLabel: { fontSize: 10, color: "#78716c", width: 140, textAlign: "right", marginRight: 16 },
  totalValue: { fontSize: 10, color: "#1c1917", width: 100, textAlign: "right" },
  grandTotalLabel: { fontSize: 12, fontFamily: "Helvetica-Bold", color: "#1c1917", width: 140, textAlign: "right", marginRight: 16 },
  grandTotalValue: { fontSize: 12, fontFamily: "Helvetica-Bold", color: "#d97706", width: 100, textAlign: "right" },

  // Footer
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, textAlign: "center", fontSize: 8, color: "#a8a29e" },
});

function QuotePdfDocument({ quote }: { quote: Quote }) {
  const subtotal = calcItemsSubtotal(quote);
  const total = calcTotal(quote);

  const distTotals = quote.sections.map((section) => ({
    name: section.distributionName,
    amount: section.lines.reduce((sum, l) => sum + l.qty * l.unitPriceSnapshot, 0),
  }));

  return (
    <Document>
      <Page size="A4" style={s.page}>

        {/* Header */}
        <View style={s.header}>
          <Image src={logoUrl} style={s.logo} />
          <View>
            <Text style={s.businessName}>Franco's Eventos & Decoración</Text>
            <Text style={s.quoteLabel}>Cotización</Text>
            <Text style={s.quoteNumber}>#{String(quote.quoteNumber).padStart(4, "0")}</Text>
          </View>
        </View>

        <View style={s.divider} />

        {/* Datos del cliente */}
        <Text style={s.sectionTitle}>Datos del cliente</Text>
        <View style={s.clientGrid}>
          <View style={s.clientField}>
            <Text style={s.fieldLabel}>Cliente</Text>
            <Text style={s.fieldValue}>{quote.clientName}</Text>
          </View>
          {quote.clientContact && (
            <View style={s.clientField}>
              <Text style={s.fieldLabel}>Contacto</Text>
              <Text style={s.fieldValue}>{quote.clientContact}</Text>
            </View>
          )}
          <View style={s.clientField}>
            <Text style={s.fieldLabel}>Fecha del evento</Text>
            <Text style={s.fieldValue}>{formatDate(quote.eventDate)}</Text>
          </View>
          {quote.eventType && (
            <View style={s.clientField}>
              <Text style={s.fieldLabel}>Tipo de evento</Text>
              <Text style={s.fieldValue}>{quote.eventType}</Text>
            </View>
          )}
          {quote.description && (
            <View style={s.clientFieldFull}>
              <Text style={s.fieldLabel}>Descripción</Text>
              <Text style={s.fieldValue}>{quote.description}</Text>
            </View>
          )}
        </View>

        <View style={s.divider} />

        {/* Distribuciones */}
        <Text style={s.sectionTitle}>Resumen por distribución</Text>
        <View style={s.tableHeader}>
          <Text style={[s.tableHeaderText, s.colDist]}>Distribución</Text>
          <Text style={[s.tableHeaderText, s.colAmount]}>Total</Text>
        </View>
        {distTotals.map((d) => (
          <View key={d.name} style={s.tableRow}>
            <Text style={[s.distName, s.colDist]}>{d.name}</Text>
            <Text style={[s.distAmount, s.colAmount]}>{MXN(d.amount)}</Text>
          </View>
        ))}

        {/* Totales */}
        <View style={s.totalsBox}>
          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Subtotal</Text>
            <Text style={s.totalValue}>{MXN(subtotal)}</Text>
          </View>
          {quote.laborCost > 0 && (
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Mano de obra</Text>
              <Text style={s.totalValue}>{MXN(quote.laborCost)}</Text>
            </View>
          )}
          {quote.discount > 0 && (
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Descuento</Text>
              <Text style={s.totalValue}>-{MXN(quote.discount)}</Text>
            </View>
          )}
          <View style={[s.totalRow, { marginTop: 6 }]}>
            <Text style={s.grandTotalLabel}>Total</Text>
            <Text style={s.grandTotalValue}>{MXN(total)}</Text>
          </View>
        </View>

        {/* Footer */}
        <Text style={s.footer}>Franco's Eventos & Decoración — Cotización #{String(quote.quoteNumber).padStart(4, "0")}</Text>

      </Page>
    </Document>
  );
}

export async function downloadQuotePdf(quote: Quote) {
  const defaultName = `cotizacion-${String(quote.quoteNumber).padStart(4, "0")}-${quote.clientName.replace(/\s+/g, "-").toLowerCase()}.pdf`;

  const filePath = await save({
    defaultPath: defaultName,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });

  if (!filePath) return; // usuario canceló

  const blob = await pdf(<QuotePdfDocument quote={quote} />).toBlob();
  const buffer = await blob.arrayBuffer();
  await writeFile(filePath, new Uint8Array(buffer));
}
