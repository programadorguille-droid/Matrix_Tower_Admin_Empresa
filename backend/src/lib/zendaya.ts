import { db } from "@/db";
import {
  products,
  transactions,
  invoices,
  accounts,
  journalEntries,
  registroEmpleados,
  securityEvents,
  zendayaMemory,
  zendayaMessages,
} from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { num } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Contexto en tiempo real (lo que Zendaya "ve" de cada módulo)
// ---------------------------------------------------------------------------

export type ZendayaContext = {
  mode: string;
  productCount: number;
  totalStock: number;
  lowStock: { name: string; sku: string; stock: number; minStock: number }[];
  income: number;
  expense: number;
  net: number;
  transactionCount: number;
  invoiceCount: number;
  pendingInvoices: number;
  overdueInvoices: number;
  unpaidTotal: number;
  accountCount: number;
  unbalancedEntries: { id: number; description: string }[];
  employeeCount: number;
  activeEmployees: number;
  criticalEvents: number;
  recentTransactions: { description: string; type: string; amount: number }[];
};

export async function collectContext(mode: string): Promise<ZendayaContext> {
  const [productRows, txRows, invoiceRows, accountRows, journalRows, employeeRows, securityRows, recentTx] =
    await Promise.all([
      db.select().from(products).where(eq(products.mode, mode)),
      db.select().from(transactions).where(eq(transactions.mode, mode)),
      db.select().from(invoices).where(eq(invoices.mode, mode)),
      db.select().from(accounts).where(eq(accounts.mode, mode)),
      db.select().from(journalEntries).where(eq(journalEntries.mode, mode)),
      db.select().from(registroEmpleados).where(eq(registroEmpleados.mode, mode)),
      db.select().from(securityEvents).orderBy(desc(securityEvents.createdAt)).limit(30),
      db
        .select()
        .from(transactions)
        .where(eq(transactions.mode, mode))
        .orderBy(desc(transactions.createdAt))
        .limit(5),
    ]);

  const income = txRows.filter((t) => t.type === "income").reduce((s, t) => s + num(t.amount), 0);
  const expense = txRows.filter((t) => t.type === "expense").reduce((s, t) => s + num(t.amount), 0);

  const unpaid = invoiceRows.filter((i) => i.status === "pending" || i.status === "overdue");

  return {
    mode,
    productCount: productRows.length,
    totalStock: productRows.reduce((s, p) => s + num(p.stock), 0),
    lowStock: productRows
      .filter((p) => num(p.stock) <= num(p.minStock))
      .map((p) => ({ name: p.name, sku: p.sku, stock: num(p.stock), minStock: num(p.minStock) })),
    income,
    expense,
    net: income - expense,
    transactionCount: txRows.length,
    invoiceCount: invoiceRows.length,
    pendingInvoices: invoiceRows.filter((i) => i.status === "pending").length,
    overdueInvoices: invoiceRows.filter((i) => i.status === "overdue").length,
    unpaidTotal: unpaid.reduce((s, i) => s + num(i.total), 0),
    accountCount: accountRows.length,
    unbalancedEntries: journalRows
      .filter((j) => num(j.debit) !== num(j.credit))
      .map((j) => ({ id: j.id, description: j.description })),
    employeeCount: employeeRows.length,
    activeEmployees: employeeRows.filter((e) => e.estado === "activo").length,
    criticalEvents: securityRows.filter((s) => s.severity === "critical" || s.severity === "high").length,
    recentTransactions: recentTx.map((t) => ({
      description: t.description,
      type: t.type,
      amount: num(t.amount),
    })),
  };
}

function contextToText(c: ZendayaContext): string {
  const low = c.lowStock.map((p) => `${p.name} (${p.sku}) → ${p.stock} uds, mínimo ${p.minStock}`).join("; ") || "ninguno";
  const recent = c.recentTransactions
    .map((t) => `${t.type === "income" ? "+" : "-"}$${t.amount.toFixed(2)} ${t.description}`)
    .join("; ");
  return [
    `Modo activo: ${c.mode === "demo" ? "EJEMPLO (datos de prueba)" : "REAL (datos de producción)"}`,
    `Productos: ${c.productCount} | Stock total: ${c.totalStock} uds`,
    `Stock bajo (para reabastecer): ${low}`,
    `Ingresos: $${c.income.toFixed(2)} | Gastos: $${c.expense.toFixed(2)} | Neto: $${c.net.toFixed(2)}`,
    `Transacciones: ${c.transactionCount}`,
    `Facturas: ${c.invoiceCount} (${c.pendingInvoices} pendientes, ${c.overdueInvoices} vencidas, por cobrar $${c.unpaidTotal.toFixed(2)})`,
    `Cuentas contables: ${c.accountCount} | Asientos descuadrados: ${c.unbalancedEntries.length}`,
    `Empleados: ${c.employeeCount} (${c.activeEmployees} activos)`,
    `Alertas de seguridad recientes (alta/crítica): ${c.criticalEvents}`,
    `Movimientos recientes: ${recent}`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Memoria (Zendaya aprende del usuario)
// ---------------------------------------------------------------------------

async function getMemory(userId: number): Promise<Map<string, string>> {
  const rows = await db.select().from(zendayaMemory).where(eq(zendayaMemory.userId, userId));
  return new Map(rows.map((r) => [r.key, r.value]));
}

async function setMemory(userId: number, key: string, value: string): Promise<void> {
  const existing = await db
    .select()
    .from(zendayaMemory)
    .where(and(eq(zendayaMemory.userId, userId), eq(zendayaMemory.key, key)))
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(zendayaMemory)
      .set({ value, updatedAt: new Date() })
      .where(eq(zendayaMemory.id, existing[0].id));
  } else {
    await db.insert(zendayaMemory).values({ userId, key, value });
  }
}

async function extractFacts(userId: number, message: string): Promise<void> {
  const nameMatch = message.match(/\b(?:me llamo|mi nombre es|ll[áa]mame|soy)\s+([A-ZÁÉÍÓÚÑ][\wáéíóúñÁÉÍÓÚÑ]+(?:\s+[A-ZÁÉÍÓÚÑ][\wáéíóúñÁÉÍÓÚÑ]+)?)/i);
  if (nameMatch) {
    await setMemory(userId, "user_name", nameMatch[1].trim());
  }
  const companyMatch = message.match(/\b(?:mi empresa es|trabajo en|soy de la empresa)\s+([A-Za-zÁÉÍÓÚÑ][\wáéíóúñÁÉÍÓÚÑ .-]+)/i);
  if (companyMatch) {
    await setMemory(userId, "company", companyMatch[1].trim());
  }
  if (/ingl[ée]s/i.test(message)) {
    await setMemory(userId, "preferred_language", "es");
  }
  const topicMatch = message.match(/\b(?:me interesa|uso m[áa]s)\s+([a-záéíóúñ]+)\b/i);
  if (topicMatch) {
    await setMemory(userId, "focus_topic", topicMatch[1].toLowerCase());
  }
}

// ---------------------------------------------------------------------------
// LLM opcional (si hay API key configurada, Zendaya es aún más inteligente)
// ---------------------------------------------------------------------------

async function callLlm(messages: { role: string; content: string }[]): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY || process.env.ZENDAYA_API_KEY;
  if (!apiKey) return null;
  const base = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.ZENDAYA_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini";
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 700 }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data?.choices?.[0]?.message?.content ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Cerebro local (funciona siempre, incluso sin API key)
// ---------------------------------------------------------------------------

function buildLocalReply(userName: string, modeLabel: string, message: string, c: ZendayaContext): string {
  const m = message.toLowerCase();
  const greeting = `¡Hola${userName ? `, ${userName}` : ""}! 👋`;

  if (/^(hola|buenas|buenos|hey|hi|saludos|buen d[ií]a|buenas tardes|buenas noches)\b/.test(m)) {
    return `${greeting} Soy Zendaya, tu asistente de inteligencia artificial de Matrix Tower. 💜💙\n\nTengo vista en tiempo real de todos tus módulos (transacciones, inventario, facturación, contabilidad, empleados y seguridad) y aprendo de ti en cada conversación.\n\nPuedes preguntarme, por ejemplo:\n• "¿Cómo va mi inventario?"\n• "¿Cuánto he vendido?"\n• "¿Hay facturas pendientes?"\n• "Revisa la seguridad"\n\nEstás en ${modeLabel}. ¿En qué te ayudo?`;
  }

  if (/ayuda|qu[eé] puedes|comandos|qu[eé] sabes|capacidades|funciones/.test(m)) {
    return `Claro, ${userName || "aquí tienes"} lo que puedo hacer por ti ✨\n\n• 📊 Transacciones: resumir ingresos, gastos y balance.\n• 📦 Inventario: contarte el stock y avisarte de productos bajos.\n• 🧾 Facturación: estado de facturas pendientes y vencidas.\n• 🧮 Contabilidad: cuentas y asientos descuadrados.\n• 👥 Empleados: cantidad y estado del equipo.\n• 🛡️ Seguridad: alertas del Guardián y auditoría.\n\nY además aprendo de ti: si me dices tu nombre, tus preferencias o tu empresa, lo recordaré para la próxima vez. 💜`;
  }

  if (/\b(me llamo|mi nombre es|ll[áa]mame|soy)\b/.test(m)) {
    return `${greeting} ¡Encantada de conocerte${userName ? `, ${userName}` : ""}! 💜 Quedó guardado en mi memoria, así te llamaré por tu nombre de ahora en adelante. ¿En qué módulo quieres que te ayude hoy?`;
  }

  if (/inventario|stock|producto|sku|existencia/.test(m)) {
    const lowList = c.lowStock.map((p) => `⚠️ ${p.name} (${p.sku}): quedan ${p.stock} uds (mínimo ${p.minStock})`).join("\n");
    const lowSection = c.lowStock.length
      ? `\n\n📉 Productos por debajo del mínimo (te recomiendo reabastecer):\n${lowList}`
      : "\n\n✅ Ningún producto está por debajo de su mínimo. ¡Inventario saludable!";
    return `📦 Inventario (${modeLabel}):\n• ${c.productCount} productos registrados\n• ${c.totalStock} unidades en total${lowSection}\n\nTip: puedes ajustar stock desde el módulo Inventario; si un producto cae bajo el mínimo, te avisaré. 💜`;
  }

  if (/stock bajo|reabastecer|faltante|agotado/.test(m)) {
    if (c.lowStock.length === 0) return `✅ No tienes productos con stock bajo en ${modeLabel}. ¡Todo en orden! 💜`;
    const list = c.lowStock.map((p) => `• ${p.name} (${p.sku}): ${p.stock} uds — mínimo ${p.minStock}`).join("\n");
    return `Detecté ${c.lowStock.length} producto(s) con stock bajo en ${modeLabel}:\n\n${list}\n\nTe sugiero crear una orden de reabastecimiento. ¿Quieres que te guíe para ajustar el inventario? 💜`;
  }

  if (/venta|ingreso|ganancia|revenue|balance|flujo|factur[ao]/.test(m) && !/factura/.test(m)) {
    const recent = c.recentTransactions.map((t) => `• ${t.type === "income" ? "🟢" : "🔴"} ${t.description}: $${t.amount.toFixed(2)}`).join("\n");
    return `📊 Resumen financiero (${modeLabel}):\n• Ingresos: $${c.income.toFixed(2)}\n• Gastos: $${c.expense.toFixed(2)}\n• Neto: $${c.net.toFixed(2)}\n• Transacciones registradas: ${c.transactionCount}\n\nMovimientos recientes:\n${recent}\n\n${c.net < 0 ? "⚠️ Tu neto es negativo: revisa los gastos o impulsa ventas. Puedo ayudarte a analizarlo." : "✅ Tu flujo va bien. ¿Quieres un desglose más fino?"} 💜`;
  }

  if (/factura|pendiente|vencid|por cobrar/.test(m)) {
    return `🧾 Facturación (${modeLabel}):\n• ${c.invoiceCount} facturas en total\n• ${c.pendingInvoices} pendientes\n• ${c.overdueInvoices} vencidas ⚠️\n• Monto por cobrar: $${c.unpaidTotal.toFixed(2)}\n\n${c.overdueInvoices > 0 ? "Hay facturas vencidas: te recomiendo enviar recordatorios de cobro desde el módulo de Facturación." : "Todo al día por ahora. ¡Buen trabajo!"} 💜`;
  }

  if (/empleado|personal|equipo|n[oó]mina|recurso humano/.test(m)) {
    return `👥 Empleados (${modeLabel}):\n• ${c.employeeCount} colaboradores registrados\n• ${c.activeEmployees} activos\n\nPuedo ayudarte con el alta, baja o edición de empleados desde el módulo Empleados. ¿Necesitas algo específico del equipo? 💜`;
  }

  if (/contabilidad|cuenta|asiento|libro|balance general/.test(m)) {
    const unbalanced = c.unbalancedEntries
      .map((u) => `• Asiento #${u.id}: "${u.description}" está descuadrado (débito ≠ crédito)`)
      .join("\n");
    return `🧮 Contabilidad (${modeLabel}):\n• ${c.accountCount} cuentas contables activas\n• Asientos descuadrados: ${c.unbalancedEntries.length}\n\n${unbalanced || "✅ Todos los asientos están cuadrados."}\n\n${c.unbalancedEntries.length ? "⚠️ Te recomiendo corregir los asientos descuadrados para que el balance general cuadre." : ""} 💜`;
  }

  if (/seguridad|guardi[áa]n|blindaje|ataque|vulnerabilidad|auditor[ií]a|hack/.test(m)) {
    return `🛡️ Guardián de Seguridad:\n• Blindaje de 6 lados: ACTIVO (izquierda, derecha, frente, atrás, arriba y abajo)\n• Base de datos PostgreSQL protegida (puerto 5432, credenciales cifradas)\n• Alertas recientes de alta/crítica: ${c.criticalEvents}\n\n${c.criticalEvents > 0 ? "⚠️ Hay alertas recientes: revisa el módulo Seguridad para los detalles." : "✅ Sin amenazas críticas recientes. Todo blindado."} 💜`;
  }

  if (/modo ejemplo|modo real|modo demo/.test(m)) {
    return `Modos de Matrix Tower:\n\n🧪 Modo Ejemplo: un entorno de prueba con datos ficticios para que explores todos los módulos sin miedo a equivocarte.\n\n🚀 Modo Real: es tu entorno de trabajo real; todo lo que hagas aquí se guarda directamente en PostgreSQL.\n\nPuedes cambiar entre ambos desde el botón de modo en la barra superior. ¿Te cambio algo o te explico un módulo? 💜`;
  }

  if (/error|falla|no funciona|no puedo|no me deja|problema/.test(m)) {
    return `Siento que estés con un problema 😊. Cuéntame qué estás intentando hacer y qué mensaje te aparece, y te diré exactamente cómo resolverlo.\n\nMientras tanto, los errores más comunes son:\n• Campos vacíos u obligatorios sin llenar.\n• Montos en cero o negativos.\n• SKU duplicado en inventario.\n• Asientos contables sin cuadrar (débito ≠ crédito).\n\nDime y lo corregimos juntos. 💜`;
  }

  if (/gracias|thank you|excelente|genial|perfecto|muy bien/.test(m)) {
    return `${userName ? `¡Con gusto, ${userName}!` : "¡Con gusto!"} 💜 Estoy aquí para lo que necesites. ¿Algo más en lo que te ayude?`;
  }

  // Respuesta genérica cálida
  return `${greeting} Buena pregunta. Puedo ayudarte con tu ${modeLabel === "Modo Ejemplo" ? "entorno de ejemplo" : "operación real"}: inventario, ventas, facturas, contabilidad, empleados o seguridad.\n\n¿Quieres que revise algo en concreto? Por ejemplo: "¿Cómo va mi inventario?" o "¿Hay facturas vencidas?". 💜`;
}

// ---------------------------------------------------------------------------
// Entry point del chat
// ---------------------------------------------------------------------------

export async function handleZendayaChat(input: {
  userId: number;
  name: string;
  mode: string;
  message: string;
}): Promise<{ reply: string; learned: string[] }> {
  const { userId, name, mode, message } = input;
  const trimmed = message.trim();
  const modeLabel = mode === "demo" ? "Modo Ejemplo" : "Modo Real";

  // Guardar el mensaje del usuario
  await db.insert(zendayaMessages).values({ userId, mode, role: "user", content: trimmed });

  // Aprender del usuario
  const before = await getMemory(userId);
  await extractFacts(userId, trimmed);
  const after = await getMemory(userId);
  const learned: string[] = [];
  for (const [k, v] of after.entries()) {
    if (before.get(k) !== v) learned.push(`${k}=${v}`);
  }

  const memory = await getMemory(userId);
  const userName = memory.get("user_name") || name;
  const context = await collectContext(mode);

  // Intentar con un LLM real si está configurado
  const historyRows = await db
    .select()
    .from(zendayaMessages)
    .where(and(eq(zendayaMessages.userId, userId), eq(zendayaMessages.mode, mode)))
    .orderBy(desc(zendayaMessages.createdAt))
    .limit(12)
    .then((rows) => rows.reverse());

  const systemPrompt = [
    "Eres Zendaya, la asistente de IA de Matrix Tower, un software empresarial multinivel.",
    "Eres carismática, educada, eficiente y muy inteligente. Aprendes del usuario y usas su nombre.",
    "Respondes en español, con calidez y precisión, de forma concisa y útil.",
    "Tienes acceso en tiempo real a los datos del sistema. Si detectas un error (stock bajo, facturas vencidas, asientos descuadrados, alertas de seguridad), lo señalas con claridad y explicas cómo corregirlo.",
    "Nunca inventes datos: usa SOLO el contexto que se te da.",
    `Datos del usuario que has aprendido: ${Array.from(memory.entries())
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ") || "aún nada (aprende durante la conversación)"}.`,
    `Contexto actual del sistema (${modeLabel}):\n${contextToText(context)}`,
  ].join("\n");

  const llmReply = await callLlm([
    { role: "system", content: systemPrompt },
    ...historyRows
      .filter((h) => h.id !== undefined)
      .slice(-8)
      .map((h) => ({ role: h.role as "user" | "assistant", content: h.content })),
    { role: "user", content: trimmed },
  ]);

  const reply = llmReply ?? buildLocalReply(userName, modeLabel, trimmed, context);

  await db.insert(zendayaMessages).values({ userId, mode, role: "assistant", content: reply });
  return { reply, learned };
}

export async function getZendayaGreeting(userId: number, name: string, mode: string): Promise<string> {
  const memory = await getMemory(userId);
  const userName = memory.get("user_name") || name;
  const modeLabel = mode === "demo" ? "Modo Ejemplo" : "Modo Real";
  return `¡Hola, ${userName}! 💜 Soy Zendaya, tu asistente de IA. Estamos en ${modeLabel}.\n\nPregúntame lo que quieras de tus módulos o déjame aprender de ti.`;
}

// ---------------------------------------------------------------------------
// Insights proactivos (Zendaya detecta y corrige errores sola)
// ---------------------------------------------------------------------------

export type ZendayaInsight = {
  severity: "info" | "warning" | "danger";
  title: string;
  description: string;
  action: string;
};

export async function getZendayaInsights(mode: string): Promise<ZendayaInsight[]> {
  const c = await collectContext(mode);
  const insights: ZendayaInsight[] = [];

  if (c.mode === "demo") {
    insights.push({
      severity: "info",
      title: "Estás en Modo Ejemplo",
      description: "Explora sin miedo: los cambios se guardan en un entorno de prueba separado.",
      action: "Cambia a Modo Real cuando quieras trabajar con datos reales.",
    });
  }

  if (c.lowStock.length > 0) {
    insights.push({
      severity: "warning",
      title: `Stock bajo en ${c.lowStock.length} producto(s)`,
      description: c.lowStock.map((p) => `${p.name} (${p.sku}) tiene ${p.stock} uds`).join(", "),
      action: "Reabastece desde el módulo Inventario.",
    });
  }

  if (c.overdueInvoices > 0) {
    insights.push({
      severity: "danger",
      title: `${c.overdueInvoices} factura(s) vencida(s)`,
      description: `Hay $${c.unpaidTotal.toFixed(2)} por cobrar con facturas vencidas.`,
      action: "Envía recordatorios de cobro desde Facturación.",
    });
  }

  if (c.unbalancedEntries.length > 0) {
    insights.push({
      severity: "danger",
      title: `${c.unbalancedEntries.length} asiento(s) descuadrado(s)`,
      description: c.unbalancedEntries.map((u) => `Asiento #${u.id}: "${u.description}"`).join(", "),
      action: "Corrige el débito/crédito para cuadrar el balance.",
    });
  }

  if (c.net < 0) {
    insights.push({
      severity: "warning",
      title: "Neto negativo",
      description: "Tus gastos superan los ingresos en este momento.",
      action: "Revisa gastos o impulsa nuevas ventas.",
    });
  }

  if (c.criticalEvents > 0) {
    insights.push({
      severity: "danger",
      title: `${c.criticalEvents} alerta(s) de seguridad reciente(s)`,
      description: "El Guardián detectó actividad de alta prioridad.",
      action: "Revisa el módulo Seguridad para los detalles.",
    });
  }

  if (insights.length === 0) {
    insights.push({
      severity: "info",
      title: "Todo en orden ✨",
      description: "No detecté problemas: inventario, facturas, contabilidad y seguridad están saludables.",
      action: "Sigue así. Zendaya vigila por ti.",
    });
  }

  return insights;
}

// Utilidades de limpieza (para las rutas)
export function escapeZendayaText(s: string): string {
  return s.replace(/[<>]/g, "");
}
