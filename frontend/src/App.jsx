import { useCallback, useEffect, useState } from "react";

const API = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/+$/, "");
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};
const emptyForm = () => ({ descricao: "", tipo: "entrada", valor: "", data: today() });

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(API + "/api" + path, {
      ...options,
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new Error("Não foi possível conectar à API. Verifique se o servidor está em execução.");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.erro || "Não foi possível concluir a operação.");
  }
  return res.status === 204 ? null : res.json();
}

export default function App() {
  const [mes, setMes] = useState(today().slice(0, 7));
  const [itens, setItens] = useState([]);
  const [resumo, setResumo] = useState({ entradas: 0, saidas: 0, saldo: 0 });
  const [form, setForm] = useState(emptyForm);
  const [editando, setEditando] = useState(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!mes) return;
    let ativo = true;
    Promise.all([request("/lancamentos"), request("/resumo?mes=" + encodeURIComponent(mes))])
      .then(([lista, totais]) => {
        if (!ativo) return;
        setItens(lista);
        setResumo(totais);
      })
      .catch((e) => { if (ativo) setErro(e.message); });
    return () => { ativo = false; };
  }, [mes, versao]);

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  function cancelar() {
    setForm(emptyForm());
    setEditando(null);
  }

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setOcupado(true);
    try {
      await request(editando ? "/lancamentos/" + editando : "/lancamentos", {
        method: editando ? "PUT" : "POST",
        body: JSON.stringify({ ...form, valor: Number(form.valor) }),
      });
      setMes(form.data.slice(0, 7));
      cancelar();
      setVersao((v) => v + 1);
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  const editar = useCallback((l) => {
    setEditando(l.id);
    setForm({ descricao: l.descricao, tipo: l.tipo, valor: String(l.valor), data: l.data });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  async function excluir(l) {
    if (!window.confirm("Excluir este lançamento?")) return;
    setErro("");
    setOcupado(true);
    try {
      await request("/lancamentos/" + l.id, { method: "DELETE" });
      if (editando === l.id) cancelar();
      setVersao((v) => v + 1);
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  const doMes = itens.filter((l) => l.data.startsWith(mes + "-"));

  return (
    <main>
      <header>
        <div>
          <h1>Controle de Caixa</h1>
          <p>Registre as entradas e saídas do seu negócio.</p>
        </div>
        <label>Mês de referência
          <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} />
        </label>
      </header>

      {erro && <div className="erro" role="alert">{erro}</div>}

      <section className="totais" aria-label="Totais do mês">
        <div className="cartao"><span>Entradas do mês</span><strong className="entrada">{money.format(resumo.entradas)}</strong></div>
        <div className="cartao"><span>Saídas do mês</span><strong className="saida">{money.format(resumo.saidas)}</strong></div>
        <div className="cartao"><span>Saldo do mês</span><strong>{money.format(resumo.saldo)}</strong></div>
      </section>

      <section className="cartao">
        <h2>{editando ? "Editar lançamento" : "Novo lançamento"}</h2>
        <form onSubmit={salvar}>
          <label className="descricao">Descrição
            <input required maxLength={120} placeholder="Ex.: venda no balcão" value={form.descricao} onChange={set("descricao")} />
          </label>
          <label>Tipo
            <select value={form.tipo} onChange={set("tipo")}>
              <option value="entrada">Entrada</option>
              <option value="saida">Saída</option>
            </select>
          </label>
          <label>Valor (R$)
            <input required type="number" min="0.01" max="1000000000" step="0.01" placeholder="0,00" value={form.valor} onChange={set("valor")} />
          </label>
          <label>Data
            <input required type="date" value={form.data} onChange={set("data")} />
          </label>
          <div className="acoes">
            <button className="primario" disabled={ocupado}>{editando ? "Salvar alterações" : "Adicionar"}</button>
            {editando && <button type="button" onClick={cancelar}>Cancelar</button>}
          </div>
        </form>
      </section>

      <section className="cartao">
        <h2>Lançamentos do mês</h2>
        {doMes.length === 0 ? <p className="vazio">Nenhum lançamento neste mês.</p> : (
          <div className="tabela">
            <table>
              <thead><tr><th>Data</th><th>Descrição</th><th>Tipo</th><th className="direita">Valor</th><th></th></tr></thead>
              <tbody>
                {doMes.map((l) => (
                  <tr key={l.id}>
                    <td>{l.data.split("-").reverse().join("/")}</td>
                    <td>{l.descricao}</td>
                    <td>{l.tipo === "entrada" ? "Entrada" : "Saída"}</td>
                    <td className={"direita " + l.tipo}>{l.tipo === "saida" ? "- " : ""}{money.format(l.valor)}</td>
                    <td className="direita acoes">
                      <button disabled={ocupado} onClick={() => editar(l)}>Editar</button>
                      <button disabled={ocupado} onClick={() => excluir(l)}>Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
