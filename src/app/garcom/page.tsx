"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ProtegerRota from "@/components/ProtegerRota";

export default function PainelGarcom() {
  const [pedidosProntos, setPedidosProntos] = useState<any[]>([]);
  const [mesasConta, setMesasConta] = useState<any[]>([]);
  const [todasMesas, setTodasMesas] = useState<any[]>([]);
  const [cardapio, setCardapio] = useState<any[]>([]);

  // Estados para Lançar Novo Pedido (Atendimento Híbrido)
  const [abrindoNovoPedido, setAbrindoNovoPedido] = useState(false);
  const [mesaNovoPedido, setMesaNovoPedido] = useState<string>("");
  const [carrinhoGarcom, setCarrinhoGarcom] = useState<any[]>([]);
  const [obsGarcom, setObsGarcom] = useState("");
  const [enviandoPedido, setEnviandoPedido] = useState(false);

  // Estados para Fechar Conta na Mesa
  const [mesaFechando, setMesaFechando] = useState<any>(null);
  const [pedidosDaMesa, setPedidosDaMesa] = useState<any[]>([]);
  const [taxaServico, setTaxaServico] = useState(true);
  const [dividirPor, setDividirPor] = useState(1);
  const [formaPagamento, setFormaPagamento] = useState("Cartão de Crédito");

  const [somAtivo, setSomAtivo] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const tocarAlerta = () => {
    if (!audioCtxRef.current) return;
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([200, 100, 200]);
    }
    try {
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();
      const notas = [
        { freq: 1108.73, inicio: 0, duracao: 0.14 },
        { freq: 1479.98, inicio: 0.13, duracao: 0.14 },
        { freq: 1661.22, inicio: 0.26, duracao: 0.35 },
      ];
      notas.forEach((nota) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(nota.freq, ctx.currentTime + nota.inicio);
        gain.gain.setValueAtTime(0.001, ctx.currentTime + nota.inicio);
        gain.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + nota.inicio + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + nota.inicio + nota.duracao);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + nota.inicio);
        osc.stop(ctx.currentTime + nota.inicio + nota.duracao);
      });
    } catch (e) {
      console.error("Erro ao tocar som:", e);
    }
  };

  const ativarSom = () => {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
    if (audioCtxRef.current.state === "suspended") audioCtxRef.current.resume();
    setSomAtivo(true);
    setTimeout(() => tocarAlerta(), 50);
  };

  const carregarDados = async () => {
    const { data: prontos } = await supabase
      .from("pedidos")
      .select("*, mesas(numero), itens_pedido(id, quantidade, itens_cardapio(nome))")
      .eq("status", "pronto")
      .order("pronto_em", { ascending: true });
    if (prontos) setPedidosProntos(prontos);

    const { data: mesas } = await supabase.from("mesas").select("*").order("numero");
    if (mesas) {
      setTodasMesas(mesas);
      setMesasConta(mesas.filter((m) => m.status === "aguardando_pagamento"));
      if (mesas.length > 0 && !mesaNovoPedido) setMesaNovoPedido(mesas[0].id);
    }

    const { data: itens } = await supabase
      .from("itens_cardapio")
      .select("*, categorias(nome)")
      .eq("disponivel", true)
      .order("nome");
    if (itens) setCardapio(itens);
  };

  useEffect(() => {
    carregarDados();
    const channel = supabase
      .channel("garcom-realtime")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "pedidos" }, (payload) => {
        carregarDados();
        if (payload.new.status === "pronto") tocarAlerta();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "mesas" }, (payload) => {
        carregarDados();
        if (payload.new.status === "aguardando_pagamento") tocarAlerta();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const addCarrinho = (item: any) => {
    setCarrinhoGarcom((prev) => {
      const existe = prev.find((i) => i.id === item.id);
      if (existe) return prev.map((i) => (i.id === item.id ? { ...i, quantidade: i.quantidade + 1 } : i));
      return [...prev, { ...item, quantidade: 1 }];
    });
  };

  const remCarrinho = (id: string) => {
    setCarrinhoGarcom((prev) =>
      prev.map((i) => (i.id === id ? { ...i, quantidade: i.quantidade - 1 } : i)).filter((i) => i.quantidade > 0)
    );
  };

  const totalCarrinhoGarcom = carrinhoGarcom.reduce((acc, i) => acc + Number(i.preco) * i.quantidade, 0);

  const enviarPedidoPeloGarcom = async () => {
    if (!mesaNovoPedido || carrinhoGarcom.length === 0) return;
    setEnviandoPedido(true);

    const { data: novoPedido, error } = await supabase
      .from("pedidos")
      .insert({
        mesa_id: mesaNovoPedido,
        status: "novo",
        total: totalCarrinhoGarcom,
        observacoes_gerais: obsGarcom ? `[Garçom] ${obsGarcom}` : "[Lançado pelo Garçom]",
      })
      .select()
      .single();

    if (novoPedido && !error) {
      const itensInsert = carrinhoGarcom.map((item) => ({
        pedido_id: novoPedido.id,
        item_id: item.id,
        quantidade: item.quantidade,
        preco_unitario: item.preco,
      }));
      await supabase.from("itens_pedido").insert(itensInsert);
      await supabase.from("mesas").update({ status: "ocupada" }).eq("id", mesaNovoPedido);

      setCarrinhoGarcom([]);
      setObsGarcom("");
      setAbrindoNovoPedido(false);
      carregarDados();
      alert("Pedido lançado e enviado para a cozinha!");
    }
    setEnviandoPedido(false);
  };

  const confirmarEntrega = async (id: string) => {
    await supabase.from("pedidos").update({ status: "entregue", entregue_em: new Date().toISOString() }).eq("id", id);
    carregarDados();
  };

  const abrirContaMesa = async (mesa: any) => {
    const { data } = await supabase
      .from("pedidos")
      .select("*, itens_pedido(id, quantidade, preco_unitario, itens_cardapio(nome))")
      .eq("mesa_id", mesa.id)
      .not("status", "in", '("pago","cancelado")');
    setPedidosDaMesa(data || []);
    setMesaFechando(mesa);
    setDividirPor(1);
    setTaxaServico(true);
  };

  const subtotal = pedidosDaMesa.reduce((acc, p) => acc + Number(p.total), 0);
  const valorTaxa = taxaServico ? subtotal * 0.1 : 0;
  const totalFinal = subtotal + valorTaxa;
  const valorPorPessoa = dividirPor > 1 ? totalFinal / dividirPor : totalFinal;

  const receberPagamentoNaMesa = async () => {
    if (!mesaFechando) return;
    if (pedidosDaMesa.length > 0) {
      const ids = pedidosDaMesa.map((p) => p.id);
      await supabase
        .from("pedidos")
        .update({
          status: "pago",
          pago_em: new Date().toISOString(),
          forma_pagamento: `${formaPagamento} (Na Mesa)`,
        })
        .in("id", ids);
    }
    await supabase.from("mesas").update({ status: "livre" }).eq("id", mesaFechando.id);
    alert(`Pagamento da Mesa ${mesaFechando.numero} confirmado (${formaPagamento})!`);
    setMesaFechando(null);
    setPedidosDaMesa([]);
    carregarDados();
  };return (
    <ProtegerRota rolesPermitidas={["garcom"]}>
      <div className="min-h-screen bg-gray-100 text-gray-800 p-6">
        <div className="max-w-4xl mx-auto flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-blue-700">🤵 Painel do Garçom</h1>
            <p className="text-gray-500 text-sm">Lançamento de pedidos, entregas e cobrança na mesa</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setAbrindoNovoPedido(!abrindoNovoPedido)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow transition"
            >
              {abrindoNovoPedido ? "✕ Fechar Cardápio" : "➕ Novo Pedido (Mesa)"}
            </button>
            <button
              onClick={ativarSom}
              className={`px-4 py-2 rounded-lg text-sm font-bold shadow transition ${
                somAtivo ? "bg-green-600 text-white" : "bg-amber-500 hover:bg-amber-600 text-white animate-bounce"
              }`}
            >
              {somAtivo ? "🔔 Som Ativo" : "🔇 Ativar Som"}
            </button>
            <Link href="/" className="bg-white border px-4 py-2 rounded-lg text-sm font-semibold shadow-sm">
              ← Início
            </Link>
          </div>
        </div>

        <div className="max-w-4xl mx-auto space-y-8">
          {/* Bloco de Lançamento Rápido de Pedido pelo Garçom */}
          {abrindoNovoPedido && (
            <section className="bg-white border-2 border-blue-600 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h2 className="text-xl font-bold text-blue-800">📝 Lançar Pedido Manual</h2>
                <select
                  value={mesaNovoPedido}
                  onChange={(e) => setMesaNovoPedido(e.target.value)}
                  className="border-2 border-blue-300 rounded-xl p-2 font-bold text-blue-900 bg-blue-50"
                >
                  {todasMesas.map((m) => (
                    <option key={m.id} value={m.id}>
                      Mesa {m.numero} ({m.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {cardapio.map((item) => {
                  const qtd = carrinhoGarcom.find((c) => c.id === item.id)?.quantidade || 0;
                  return (
                    <div key={item.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl border">
                      <div>
                        <span className="text-[11px] font-bold text-blue-600 uppercase">{item.categorias?.nome}</span>
                        <div className="font-bold text-gray-900">{item.nome}</div>
                        <div className="text-xs font-semibold text-gray-500">R$ {Number(item.preco).toFixed(2)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {qtd > 0 && (
                          <>
                            <button onClick={() => remCarrinho(item.id)} className="w-8 h-8 rounded-full bg-gray-200 font-bold">-</button>
                            <span className="font-bold w-5 text-center">{qtd}</span>
                          </>
                        )}
                        <button onClick={() => addCarrinho(item)} className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold">+</button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {carrinhoGarcom.length > 0 && (
                <div className="border-t pt-4 space-y-3">
                  <input
                    type="text"
                    placeholder="Observação para a cozinha (Ex: Sem gelo, bem passado...)"
                    value={obsGarcom}
                    onChange={(e) => setObsGarcom(e.target.value)}
                    className="w-full border rounded-xl p-2.5 text-sm bg-gray-50"
                  />
                  <button
                    onClick={enviarPedidoPeloGarcom}
                    disabled={enviandoPedido}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3.5 rounded-xl font-bold flex justify-between px-6 shadow"
                  >
                    <span>{enviandoPedido ? "Enviando..." : "Enviar Pedido para Cozinha"}</span>
                    <span>R$ {totalCarrinhoGarcom.toFixed(2)}</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Mesas Chamando para Pagar */}
          {mesasConta.length > 0 && (
            <section className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-5 shadow-sm">
              <h2 className="text-lg font-bold text-amber-900 mb-3">
                💳 Mesas Chamando para Fechar Conta (Toque para cobrar na mesa)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {mesasConta.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => abrirContaMesa(m)}
                    className="bg-amber-500 hover:bg-amber-600 text-white font-bold p-4 rounded-xl shadow flex justify-between items-center transition"
                  >
                    <span className="text-lg">Mesa {m.numero}</span>
                    <span className="text-xs bg-black/20 px-3 py-1 rounded-full">Ver Conta e Cobrar →</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Card de Cobrança na Mesa */}
          {mesaFechando && (
            <section className="bg-white border-2 border-green-600 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="text-2xl font-bold text-green-800">🧾 Conta da Mesa {mesaFechando.numero}</h3>
                <button onClick={() => setMesaFechando(null)} className="text-sm text-gray-500 font-bold">
                  ✕ Fechar
                </button>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto bg-gray-50 p-3 rounded-xl border text-sm">
                {pedidosDaMesa.map((ped) =>
                  ped.itens_pedido?.map((ip: any) => (
                    <div key={ip.id} className="flex justify-between">
                      <span>{ip.quantidade}x {ip.itens_cardapio?.nome}</span>
                      <span className="font-semibold">R$ {(ip.quantidade * Number(ip.preco_unitario)).toFixed(2)}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2 text-sm border-t pt-3">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>R$ {subtotal.toFixed(2)}</span>
                </div>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input type="checkbox" checked={taxaServico} onChange={(e) => setTaxaServico(e.target.checked)} />
                    Taxa de serviço (10%)
                  </span>
                  <span>R$ {valorTaxa.toFixed(2)}</span>
                </label>
                <div className="flex justify-between text-xl font-bold text-green-700 pt-2 border-t">
                  <span>Total a Cobrar:</span>
                  <span>R$ {totalFinal.toFixed(2)}</span>
                </div>
              </div>

              <div className="bg-blue-50 p-3 rounded-xl flex justify-between items-center text-sm">
                <span className="font-bold text-blue-900">👥 Dividir por pessoas:</span>
                <div className="flex items-center gap-3">
                  <button onClick={() => setDividirPor(Math.max(1, dividirPor - 1))} className="w-8 h-8 rounded-lg bg-white border font-bold">-</button>
                  <span className="font-bold">{dividirPor}</span>
                  <button onClick={() => setDividirPor(dividirPor + 1)} className="w-8 h-8 rounded-lg bg-white border font-bold">+</button>
                </div>
              </div>

              {dividirPor > 1 && (
                <div className="bg-blue-600 text-white p-3 rounded-xl text-center font-bold">
                  Valor por pessoa: R$ {valorPorPessoa.toFixed(2)}
                </div>
              )}

              <div>
                <p className="text-xs font-bold text-gray-600 uppercase mb-2">Pagamento recebido na mesa:</p>
                <div className="grid grid-cols-2 gap-2">
                  {["Cartão de Crédito", "Cartão de Débito", "Pix", "Dinheiro"].map((forma) => (
                    <button
                      key={forma}
                      onClick={() => setFormaPagamento(forma)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                        formaPagamento === forma ? "bg-green-700 text-white border-green-700" : "bg-gray-50 text-gray-700"
                      }`}
                    >
                      {forma}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={receberPagamentoNaMesa}
                className="w-full bg-green-600 hover:bg-green-700 text-white py-3.5 rounded-xl font-bold shadow"
              >
                ✅ Confirmar Recebimento na Mesa e Liberar
              </button>
            </section>
          )}

          {/* Pratos Prontos na Cozinha */}
          <section>
            <h2 className="text-xl font-bold mb-4">🍽️ Pratos Prontos na Cozinha ({pedidosProntos.length})</h2>
            {pedidosProntos.length === 0 ? (
              <div className="bg-white p-10 rounded-2xl text-center text-gray-400 border">
                Nenhum prato aguardando retirada na cozinha.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pedidosProntos.map((ped) => (
                  <div key={ped.id} className="bg-white border-2 border-green-500 rounded-2xl p-5 shadow-md space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-2xl font-bold text-green-700">Mesa {ped.mesas?.numero}</span>
                      <span className="bg-green-100 text-green-800 text-xs font-bold px-3 py-1 rounded-full">
                        PRONTO PARA SERVIR
                      </span>
                    </div>
                    <ul className="space-y-1 text-gray-700">
                      {ped.itens_pedido?.map((item: any) => (
                        <li key={item.id} className="font-medium">
                          • {item.quantidade}x {item.itens_cardapio?.nome}
                        </li>
                      ))}
                    </ul>
                    <button
                      onClick={() => confirmarEntrega(ped.id)}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-bold transition"
                    >
                      ✔️ Confirmar Entrega na Mesa
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </ProtegerRota>
  );
}