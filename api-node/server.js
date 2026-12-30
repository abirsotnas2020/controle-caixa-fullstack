import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.env.DATA_FILE || path.join(dir, "data", "lancamentos.json");
const app = express();

function load() {
  if (!fs.existsSync(FILE)) return { proximoId: 1, lancamentos: [] };
  return JSON.parse(fs.readFileSync(FILE, "utf8"));
}
function save(db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db, null, 2));
  fs.renameSync(FILE + ".tmp", FILE);
}
const cents = (v) => Math.round(v * 100);

function validate(b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return null;
  const { descricao, tipo, valor, data } = b;
  if (typeof descricao !== "string" || !descricao.trim() || descricao.trim().length > 120) return null;
  if (tipo !== "entrada" && tipo !== "saida") return null;
  if (typeof valor !== "number" || !Number.isFinite(valor) || cents(valor) < 1 || valor > 1000000000) return null;
  if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data) || data.startsWith("0000")) return null;
  const d = new Date(data + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== data) return null;
  return { descricao: descricao.trim(), tipo, valor: cents(valor) / 100, data };
}

const invalid = (res) => res.status(400).json({ erro: "Dados inválidos. Informe descrição, tipo, valor maior que zero e data válida." });
const missing = (res) => res.status(404).json({ erro: "Lançamento não encontrado." });

app.use(express.json());
app.use((req, res, next) => {
  res.set({
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.get("/api/lancamentos", (req, res) => {
  const list = load().lancamentos.sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  res.json(list);
});

app.get("/api/lancamentos/:id", (req, res) => {
  const item = load().lancamentos.find((l) => String(l.id) === req.params.id);
  return item ? res.json(item) : missing(res);
});

app.post("/api/lancamentos", (req, res) => {
  const v = validate(req.body);
  if (!v) return invalid(res);
  const db = load();
  const item = { id: db.proximoId++, ...v };
  db.lancamentos.push(item);
  save(db);
  res.status(201).json(item);
});

app.put("/api/lancamentos/:id", (req, res) => {
  const db = load();
  const i = db.lancamentos.findIndex((l) => String(l.id) === req.params.id);
  if (i < 0) return missing(res);
  const v = validate(req.body);
  if (!v) return invalid(res);
  db.lancamentos[i] = { id: db.lancamentos[i].id, ...v };
  save(db);
  res.json(db.lancamentos[i]);
});

app.delete("/api/lancamentos/:id", (req, res) => {
  const db = load();
  const i = db.lancamentos.findIndex((l) => String(l.id) === req.params.id);
  if (i < 0) return missing(res);
  db.lancamentos.splice(i, 1);
  save(db);
  res.sendStatus(204);
});

app.get("/api/resumo", (req, res) => {
  const mes = req.query.mes;
  if (typeof mes !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
    return res.status(400).json({ erro: "Informe o mês no formato AAAA-MM." });
  }
  let entradas = 0, saidas = 0;
  for (const l of load().lancamentos) {
    if (!l.data.startsWith(mes + "-")) continue;
    if (l.tipo === "entrada") entradas += cents(l.valor);
    else saidas += cents(l.valor);
  }
  res.json({ mes, entradas: entradas / 100, saidas: saidas / 100, saldo: (entradas - saidas) / 100 });
});

app.use((err, req, res, next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ erro: status === 500 ? "Erro interno." : "Requisição inválida." });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, "127.0.0.1", () => console.log(`API Node em http://localhost:${port}`));
