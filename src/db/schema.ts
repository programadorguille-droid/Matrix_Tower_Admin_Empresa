import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Identidad y sesiones (blindaje de acceso)
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("admin"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    mode: text("mode").notNull().default("demo"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => [index("sessions_token_idx").on(t.token), index("sessions_user_idx").on(t.userId)],
);

// ---------------------------------------------------------------------------
// Módulos de negocio (todas las tablas llevan `mode` para separar
// el Modo Ejemplo del Modo Real en la base de datos)
// ---------------------------------------------------------------------------

export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    mode: text("mode").notNull().default("real"),
    type: text("type").notNull(), // income | expense
    description: text("description").notNull(),
    category: text("category"),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    status: text("status").notNull().default("completed"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: integer("created_by"),
  },
  (t) => [index("transactions_mode_idx").on(t.mode), index("transactions_created_idx").on(t.createdAt)],
);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    mode: text("mode").notNull().default("real"),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    category: text("category"),
    stock: integer("stock").notNull().default(0),
    minStock: integer("min_stock").notNull().default(5),
    price: numeric("price", { precision: 14, scale: 2 }),
    cost: numeric("cost", { precision: 14, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("products_mode_idx").on(t.mode), index("products_sku_idx").on(t.sku)],
);

export const invoices = pgTable(
  "invoices",
  {
    id: serial("id").primaryKey(),
    mode: text("mode").notNull().default("real"),
    number: text("number").notNull(),
    client: text("client").notNull(),
    email: text("email"),
    status: text("status").notNull().default("pending"), // pending | paid | overdue
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
    tax: numeric("tax", { precision: 14, scale: 2 }).notNull().default("0"),
    total: numeric("total", { precision: 14, scale: 2 }).notNull().default("0"),
    dueDate: timestamp("due_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("invoices_mode_idx").on(t.mode)],
);

export const invoiceItems = pgTable("invoice_items", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  productId: integer("product_id"),
  description: text("description").notNull(),
  qty: integer("qty").notNull().default(1),
  price: numeric("price", { precision: 14, scale: 2 }).notNull().default("0"),
});

export const accounts = pgTable(
  "accounts",
  {
    id: serial("id").primaryKey(),
    mode: text("mode").notNull().default("real"),
    code: text("code").notNull(),
    name: text("name").notNull(),
    type: text("type").notNull().default("asset"), // asset | liability | equity | income | expense
    balance: numeric("balance", { precision: 14, scale: 2 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("accounts_mode_idx").on(t.mode)],
);

export const journalEntries = pgTable(
  "journal_entries",
  {
    id: serial("id").primaryKey(),
    mode: text("mode").notNull().default("real"),
    accountId: integer("account_id").notNull(),
    description: text("description").notNull(),
    debit: numeric("debit", { precision: 14, scale: 2 }).notNull().default("0"),
    credit: numeric("credit", { precision: 14, scale: 2 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("journal_mode_idx").on(t.mode)],
);

// Empresas (compatibles con el backend Python de Matrix Tower)
export const empresas = pgTable(
  "empresas",
  {
    id: serial("id").primaryKey(),
    nombre: text("nombre").notNull(),
    nit: text("nit"),
    activa: boolean("activa").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("empresas_nombre_idx").on(t.nombre)],
);

// ---------------------------------------------------------------------------
// Tabla compartida entre el backend Python (registro_empleados.py) y la web.
// El módulo Python hace INSERT/SELECT sobre: empresa_id, nombre, cargo, cedula,
// fecha_ingreso. Las columnas extra son extensiones de la interfaz web (NULL
// por defecto), por lo que el código Python funciona SIN cambios.
// ---------------------------------------------------------------------------
export const registroEmpleados = pgTable(
  "registro_empleados",
  {
    id: serial("id").primaryKey(),
    empresaId: integer("empresa_id").references(() => empresas.id, { onDelete: "set null" }),
    nombre: text("nombre").notNull(),
    cargo: text("cargo"),
    cedula: text("cedula"),
    fechaIngreso: timestamp("fecha_ingreso", { withTimezone: true }).notNull().defaultNow(),
    email: text("email"),
    telefono: text("telefono"),
    departamento: text("departamento"),
    salario: numeric("salario", { precision: 14, scale: 2 }),
    estado: text("estado").notNull().default("activo"), // activo | permiso | inactivo
    mode: text("mode").notNull().default("real"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("registro_empleados_empresa_idx").on(t.empresaId),
    index("registro_empleados_mode_idx").on(t.mode),
  ],
);

// ---------------------------------------------------------------------------
// Seguridad y auditoría (globales, no separadas por modo)
// ---------------------------------------------------------------------------

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id"),
    action: text("action").notNull(),
    entity: text("entity"),
    details: text("details"),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

export const securityEvents = pgTable(
  "security_events",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(),
    severity: text("severity").notNull().default("low"), // low | medium | high | critical
    description: text("description").notNull(),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("security_created_idx").on(t.createdAt)],
);

// ---------------------------------------------------------------------------
// Memoria e historial de la IA Zendaya (aprende del usuario)
// ---------------------------------------------------------------------------

export const zendayaMemory = pgTable(
  "zendaya_memory",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: text("value").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("zendaya_memory_user_key").on(t.userId, t.key)],
);

export const zendayaMessages = pgTable(
  "zendaya_messages",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mode: text("mode").notNull().default("real"),
    role: text("role").notNull(), // user | assistant
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("zendaya_msgs_user_idx").on(t.userId, t.createdAt)],
);

// ---------------------------------------------------------------------------
// Licencias y activación (claves personalizadas + prueba de 30 días)
// ---------------------------------------------------------------------------

export const licencias = pgTable(
  "licencias",
  {
    id: serial("id").primaryKey(),
    cliente: text("cliente").notNull(),
    email: text("email"),
    mac: text("mac"),
    plan: text("plan").notNull().default("empresarial"),
    key: text("key").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("licencias_cliente_idx").on(t.cliente)],
);

export const instalaciones = pgTable("instalaciones", {
  id: serial("id").primaryKey(),
  machineId: text("machine_id"),
  trialStartedAt: timestamp("trial_started_at", { withTimezone: true }).notNull().defaultNow(),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }).notNull(),
  licenseKey: text("license_key"),
  licenseCliente: text("license_cliente"),
  licensePlan: text("license_plan"),
  licenseMac: text("license_mac"),
  licenseExpiresAt: timestamp("license_expires_at", { withTimezone: true }),
  activatedAt: timestamp("activated_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
