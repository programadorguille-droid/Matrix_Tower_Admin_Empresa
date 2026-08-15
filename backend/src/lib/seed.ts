import { db } from "@/db";
import {
  users,
  products,
  transactions,
  invoices,
  invoiceItems,
  accounts,
  journalEntries,
  empresas,
  registroEmpleados,
  auditLogs,
  securityEvents,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";

const MASTER_PASSWORD = "*240712";

export async function ensureSeed(): Promise<void> {
  const existing = await db.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) return;

  // --- Usuario administrador (clave maestra *240712) -----------------------
  const [admin] = await db
    .insert(users)
    .values({
      name: "Administrador Matrix",
      email: "admin@matrixtower.com",
      passwordHash: hashPassword(MASTER_PASSWORD),
      role: "admin",
    })
    .returning({ id: users.id });

  // --- Inventario (Modo Ejemplo) ------------------------------------------
  const demoProducts = [
    { sku: "SKU-1001", name: "Colágeno Premium", category: "Bienestar", stock: 120, minStock: 20, price: 45, cost: 18 },
    { sku: "SKU-1002", name: "Ácido Hialurónico", category: "Bienestar", stock: 8, minStock: 15, price: 60, cost: 25 },
    { sku: "SKU-1003", name: "Vitamina C Serum", category: "Bienestar", stock: 340, minStock: 30, price: 32, cost: 12 },
    { sku: "SKU-1004", name: "Pack Bienestar Mensual", category: "Packs", stock: 55, minStock: 10, price: 120, cost: 55 },
    { sku: "SKU-1005", name: "Café Orgánico Energía", category: "Nutrición", stock: 240, minStock: 25, price: 28, cost: 10 },
    { sku: "SKU-1006", name: "Termo Matrix Tower", category: "Merchandising", stock: 3, minStock: 10, price: 25, cost: 9 },
    { sku: "SKU-1007", name: "Curso Liderazgo Digital", category: "Educación", stock: 999, minStock: 10, price: 199, cost: 40 },
    { sku: "SKU-1008", name: "Kit Emprendedor Pro", category: "Packs", stock: 18, minStock: 5, price: 350, cost: 150 },
  ];

  const productRows = await db
    .insert(products)
    .values(
      demoProducts.map((p) => ({
        mode: "demo",
        sku: p.sku,
        name: p.name,
        category: p.category,
        stock: p.stock,
        minStock: p.minStock,
        price: String(p.price),
        cost: String(p.cost),
      })),
    )
    .returning({ id: products.id, sku: products.sku });

  const productBySku = new Map(productRows.map((r) => [r.sku, r.id]));

  // --- Transacciones (Modo Ejemplo) ---------------------------------------
  const demoTransactions = [
    { type: "income", description: "Venta de Pack Bienestar", category: "Ventas", amount: 3600 },
    { type: "income", description: "Comisión red nivel 2", category: "Comisiones", amount: 1250 },
    { type: "expense", description: "Nómina semana 32", category: "Nómina", amount: 4800 },
    { type: "income", description: "Venta Colágeno Premium", category: "Ventas", amount: 900 },
    { type: "expense", description: "Pago a proveedor Nutrilab", category: "Proveedores", amount: 2200 },
    { type: "income", description: "Inscripción nuevos líderes", category: "Membresías", amount: 5100 },
    { type: "expense", description: "Campaña redes sociales", category: "Marketing", amount: 750 },
    { type: "income", description: "Venta Kit Emprendedor", category: "Ventas", amount: 1400 },
    { type: "expense", description: "Servicio hosting y software", category: "Servicios", amount: 320 },
    { type: "income", description: "Venta Curso Liderazgo", category: "Educación", amount: 1990 },
    { type: "expense", description: "Logística y envíos", category: "Logística", amount: 410 },
    { type: "income", description: "Bono desempeño equipo", category: "Comisiones", amount: 800 },
  ];

  await db.insert(transactions).values(
    demoTransactions.map((t) => ({
      mode: "demo",
      type: t.type,
      description: t.description,
      category: t.category,
      amount: String(t.amount),
      status: "completed",
      createdBy: admin.id,
    })),
  );

  // --- Facturas (Modo Ejemplo) --------------------------------------------
  const demoInvoices = [
    {
      number: "FAC-1001",
      client: "Laura Gómez",
      status: "paid",
      items: [{ sku: "SKU-1001", qty: 20, price: 45 }],
    },
    {
      number: "FAC-1002",
      client: "Carlos Ríos",
      status: "pending",
      items: [
        { sku: "SKU-1004", qty: 5, price: 120 },
        { sku: "SKU-1005", qty: 10, price: 28 },
      ],
    },
    {
      number: "FAC-1003",
      client: "Mariana Torres",
      status: "overdue",
      items: [{ sku: "SKU-1008", qty: 2, price: 350 }],
    },
    {
      number: "FAC-1004",
      client: "Andrés Vega",
      status: "paid",
      items: [
        { sku: "SKU-1003", qty: 40, price: 32 },
        { sku: "SKU-1002", qty: 6, price: 60 },
      ],
    },
    {
      number: "FAC-1005",
      client: "Distribuidora Norte",
      status: "pending",
      items: [{ sku: "SKU-1007", qty: 8, price: 199 }],
    },
    {
      number: "FAC-1006",
      client: "Sofía Herrera",
      status: "overdue",
      items: [{ sku: "SKU-1005", qty: 25, price: 28 }],
    },
  ];

  for (const inv of demoInvoices) {
    const subtotal = inv.items.reduce((s, i) => s + i.qty * i.price, 0);
    const tax = subtotal * 0.16;
    const total = subtotal + tax;
    const [created] = await db
      .insert(invoices)
      .values({
        mode: "demo",
        number: inv.number,
        client: inv.client,
        email: `${inv.client.split(" ")[0].toLowerCase()}@example.com`,
        status: inv.status,
        subtotal: String(subtotal.toFixed(2)),
        tax: String(tax.toFixed(2)),
        total: String(total.toFixed(2)),
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      })
      .returning({ id: invoices.id });

    await db.insert(invoiceItems).values(
      inv.items.map((i) => ({
        invoiceId: created.id,
        productId: productBySku.get(i.sku) ?? null,
        description: i.sku,
        qty: i.qty,
        price: String(i.price),
      })),
    );
  }

  // --- Contabilidad (Modo Ejemplo) ----------------------------------------
  const demoAccounts = [
    { code: "1000", name: "Caja", type: "asset", balance: 8500 },
    { code: "1100", name: "Banco Principal", type: "asset", balance: 42000 },
    { code: "1300", name: "Cuentas por cobrar", type: "asset", balance: 6200 },
    { code: "2100", name: "Cuentas por pagar", type: "liability", balance: 3800 },
    { code: "3000", name: "Capital social", type: "equity", balance: 30000 },
    { code: "4000", name: "Ingresos por ventas", type: "income", balance: 0 },
    { code: "5000", name: "Gastos operativos", type: "expense", balance: 0 },
  ];

  const accountRows = await db
    .insert(accounts)
    .values(
      demoAccounts.map((a) => ({
        mode: "demo",
        code: a.code,
        name: a.name,
        type: a.type,
        balance: String(a.balance),
      })),
    )
    .returning({ id: accounts.id, code: accounts.code });

  const accountByCode = new Map(accountRows.map((r) => [r.code, r.id]));

  const demoJournal = [
    { account: "1100", description: "Depósito inicial de ventas", debit: 3600, credit: 0 },
    { account: "4000", description: "Ingreso por ventas", debit: 0, credit: 3600 },
    { account: "5000", description: "Pago de nómina", debit: 4800, credit: 0 },
    { account: "1100", description: "Salida de banco nómina", debit: 0, credit: 4800 },
    { account: "2100", description: "Factura proveedor Nutrilab", debit: 0, credit: 2200 },
    { account: "5000", description: "Costo de mercancía", debit: 2200, credit: 0 },
    { account: "1100", description: "Cobro cliente Laura Gómez", debit: 900, credit: 0 },
    { account: "1300", description: "Aplicación de cartera", debit: 0, credit: 900 },
    { account: "5000", description: "Campaña marketing", debit: 750, credit: 0 },
    // Asiento deliberadamente descuadrado para que Zendaya lo detecte:
    { account: "1000", description: "Asiento de ajuste (revisar)", debit: 1500, credit: 0 },
  ];

  await db.insert(journalEntries).values(
    demoJournal.map((j) => ({
      mode: "demo",
      accountId: accountByCode.get(j.account) ?? 1,
      description: j.description,
      debit: String(j.debit),
      credit: String(j.credit),
    })),
  );

  // --- Empresas (estructura del backend Python) ----------------------------
  const empresaRows = await db
    .insert(empresas)
    .values([
      { nombre: "Matrix Tower SAS", nit: "900.000.001-1" },
      { nombre: "Red Emprendedores Andinos", nit: "900.000.002-2" },
    ])
    .returning({ id: empresas.id, nombre: empresas.nombre });

  const empresaMatrix = empresaRows.find((e) => e.nombre === "Matrix Tower SAS")?.id ?? 1;
  const empresaAndina = empresaRows.find((e) => e.nombre === "Red Emprendedores Andinos")?.id ?? 2;

  // --- Empleados (Modo Ejemplo) — misma tabla `registro_empleados` que usa
  //     el módulo Python registro_empleados.py ------------------------------
  const demoEmployees = [
    { empresaId: empresaMatrix, nombre: "Laura Gómez", cargo: "Líder de Red", cedula: "1.024.500.001", departamento: "Ventas", salario: 3200, estado: "activo" },
    { empresaId: empresaMatrix, nombre: "Carlos Ríos", cargo: "Distribuidor Master", cedula: "1.024.500.002", departamento: "Ventas", salario: 2800, estado: "activo" },
    { empresaId: empresaAndina, nombre: "Mariana Torres", cargo: "Coordinadora de TI", cedula: "1.024.500.003", departamento: "Tecnología", salario: 3600, estado: "activo" },
    { empresaId: empresaMatrix, nombre: "Andrés Vega", cargo: "Analista Contable", cedula: "1.024.500.004", departamento: "Finanzas", salario: 2400, estado: "activo" },
    { empresaId: empresaAndina, nombre: "Sofía Herrera", cargo: "Atención al Cliente", cedula: "1.024.500.005", departamento: "Soporte", salario: 1500, estado: "activo" },
    { empresaId: empresaMatrix, nombre: "Diego Rojas", cargo: "Gerente de Logística", cedula: "1.024.500.006", departamento: "Operaciones", salario: 2900, estado: "activo" },
    { empresaId: empresaAndina, nombre: "Valentina Peña", cargo: "Especialista en Marketing", cedula: "1.024.500.007", departamento: "Marketing", salario: 2200, estado: "permiso" },
    { empresaId: empresaMatrix, nombre: "Julián Castro", cargo: "Asesor Comercial", cedula: "1.024.500.008", departamento: "Ventas", salario: 1300, estado: "inactivo" },
  ];

  await db.insert(registroEmpleados).values(
    demoEmployees.map((e) => ({
      mode: "demo",
      empresaId: e.empresaId,
      nombre: e.nombre,
      cargo: e.cargo,
      cedula: e.cedula,
      email: `${e.nombre.split(" ")[0].toLowerCase()}@matrixtower.com`,
      telefono: "+57 300 000 0000",
      departamento: e.departamento,
      salario: String(e.salario),
      estado: e.estado,
      fechaIngreso: new Date(),
    })),
  );

  // --- Auditoría y eventos de seguridad (globales) ------------------------
  await db.insert(auditLogs).values([
    { userId: admin.id, action: "seed", entity: "sistema", details: "Inicialización de Matrix Tower", ip: "127.0.0.1" },
    { userId: admin.id, action: "login", entity: "auth", details: "Inicio de sesión del administrador", ip: "127.0.0.1" },
    { userId: admin.id, action: "create", entity: "invoice", details: "Se creó FAC-1001", ip: "127.0.0.1" },
    { userId: admin.id, action: "update", entity: "product", details: "Ajuste de inventario SKU-1003", ip: "127.0.0.1" },
    { userId: admin.id, action: "export", entity: "report", details: "Exportación de reporte de ventas", ip: "127.0.0.1" },
  ]);

  await db.insert(securityEvents).values([
    { type: "auth", severity: "medium", description: "Intento de inicio de sesión fallido (contraseña incorrecta)", ip: "192.168.0.10" },
    { type: "auth", severity: "low", description: "Sesión iniciada correctamente", ip: "127.0.0.1" },
    { type: "rate_limit", severity: "high", description: "Posible fuerza bruta bloqueada por el Guardián", ip: "203.0.113.42" },
    { type: "db", severity: "low", description: "Backup automático de PostgreSQL completado", ip: "127.0.0.1" },
    { type: "audit", severity: "low", description: "Revisión de auditoría programada", ip: "127.0.0.1" },
  ]);
}


