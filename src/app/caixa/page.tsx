"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ProtegerRota from "@/components/ProtegerRota";

export default function FrenteDeCaixa() {
  const [mesas, setMesas] = useState<any[]>([]);
  const [pedidosAbertos, setPedidosAbertos] = useState<any[]>([]);
  const [mesaSelecionada, setMesaSelecionada] = useState<any>(null);
  const [taxaServico, setTaxaServico] = useState(true);
  const [dividirPor, setDividirPor] = useState<number>(1);
  const [formaPagamento, setFormaPagamento] = useState<string>("Pix");
  const [fechando, setFechando] = useState(false);

  const carregarDadosCaixa = async () => {
    const { data: mesasData } = await supabase.from("mesas").select("*").order("numero");
    if (mesasData) setMesas(mesasData);

    const { data: pedidosData } = await supabase
      .from("pedidos")
      .select("*, itens_pedido(id, quantidade, preco_unitario, itens_cardapio(nome))")
      .not("status", "in", '("pago","cancelado")')
      .order("criado_em", { ascending: true });
    if (pedidosData) setPedidosAbertos(pedidosData);
  };

  useEffect(() => {
    carregarDadosCaixa();

    const channel = supabase
      .channel("caixa-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, () => carregarDadosCaixa())
      .on("postgres_changes", { event: "*", schema: "public", table: "mesas" }, () => carregarDadosCaixa())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const selecionarMesa = (mesa: any) => {
    setMesaSelecionada(mesa);
    setDividirPor(1);
    setFormaPagamento("Pix");
  };

  const pedidosDaMesa = mesaSelecionada
    ? pedidosAbertos.filter((p) => p.mesa_id === mesaSelecionada.id)
    : [];

  const subtotal = pedidosDaMesa.reduce((acc, p) => acc + Number(p.total), 0);
  const valorTaxa = taxaServico ? subtotal * 0.1 : 0;
  const totalFinal = subtotal + valorTaxa;
  const valorPorPessoa = dividirPor > 1 ? totalFinal / dividirPor : totalFinal;

  const cancelarPedido = async (pedidoId: string) => {
    const confirmar = window.confirm("Tem certeza que deseja CANCELAR este pedido? Ele será removido da conta.");
    if (!confirmar) return;

    await supabase.from("pedidos").update({ status: "cancelado" }).eq("id", pedidoId);

    if (pedidosDaMesa.length === 1 && mesaSelecionada) {
      await supabase.from("mesas").update({ status: "livre" }).eq("id", mesaSelecionada.id);
    }

    carregarDadosCaixa();
  };

  const fecharConta = async () => {
    if (!mesaSelecionada || pedidosDaMesa.length === 0) return;
    setFechando(true);

    const idsPedidos = pedidosDaMesa.map((p) => p.id);

    await supabase
      .from("pedidos")
      .update({
        status: "pago",
        pago_em: new Date().toISOString(),
        forma_pagamento: formaPagamento,
      })
      .in("id", idsPedidos);

    await supabase.from("mesas").update({ status: "livre" }).eq("id", mesaSelecionada.id);

    setMesaSelecionada(null);
    setFechando(false);
    carregarDadosCaixa();
    alert(`Conta da Mesa ${mesaSelecionada.numero} fechada via ${formaPagamento}!`);
  };return (
    <ProtegerRota rolesPermitidas={["caixa"]}>
      <div className="min-h-screen bg-gray-100 text-gray-800 p-6">
        <div className="max-w-7xl mx-auto flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-green-700">💰 Frente de Caixa (PDV)</h1>
            <p className="text-gray-500 text-sm">Controle de mesas, divisão de conta e fechamento</p>
          </div>
          <Link href="/" className="bg-white border px-4 py-2 rounded-lg text-sm font-semibold shadow-sm">
            ← Voltar ao Início
          </Link>
        </div>

        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border h-fit">
            <div className="flex flex-wrap gap-4 mb-4 text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-gray-300"></span> Livre
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-orange-500"></span> Ocupada
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-red-600 animate-pulse"></span> Pedindo a Conta
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {mesas.map((mesa) => {
                const temPedido = pedidosAbertos.some((p) => p.mesa_id === mesa.id);
                const selecionada = mesaSelecionada?.id === mesa.id;

                let corCard = "bg-gray-50 border-gray-200 text-gray-600";
                if (mesa.status === "aguardando_pagamento") {
                  corCard = "bg-red-50 border-red-500 text-red-700 ring-2 ring-red-300";
                } else if (mesa.status === "ocupada" || temPedido) {
                  corCard = "bg-orange-50 border-orange-400 text-orange-800";
                }

                return (
                  <button
                    key={mesa.id}
                    onClick={() => selecionarMesa(mesa)}
                    className={`p-4 rounded-xl border-2 text-center transition ${corCard} ${
                      selecionada ? "ring-4 ring-green-500" : ""
                    }`}
                  >
                    <div className="text-lg font-bold">Mesa {mesa.numero}</div>
                    <div className="text-[11px] uppercase font-semibold mt-1">
                      {mesa.status === "aguardando_pagamento"
                        ? "Conta!"
                        : mesa.status === "ocupada" || temPedido
                        ? "Ocupada"
                        : "Livre"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border flex flex-col justify-between">
            {!mesaSelecionada ? (
              <div className="text-center text-gray-400 my-auto py-16">
                Clique em uma mesa ao lado para visualizar o consumo, dividir ou fechar a conta.
              </div>
            ) : (
              <>
                <div>
                  <div className="flex justify-between items-center border-b pb-3 mb-4">
                    <h2 className="text-2xl font-bold">Mesa {mesaSelecionada.numero}</h2>
                    <span className="text-xs font-bold uppercase px-2.5 py-1 rounded bg-gray-100">
                      {mesaSelecionada.status.replace("_", " ")}
                    </span>
                  </div>

                  {pedidosDaMesa.length === 0 ? (
                    <p className="text-gray-500 text-sm py-8 text-center">
                      Nenhum consumo aberto nesta mesa.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                      {pedidosDaMesa.map((ped, idx) => (
                        <div key={ped.id} className="bg-gray-50 p-3 rounded-lg border text-sm">
                          <div className="flex justify-between items-center font-bold text-gray-700 mb-1.5">
                            <span>Pedido #{idx + 1}</span>
                            <div className="flex items-center gap-2">
                              <span className="uppercase text-[11px] text-orange-600">{ped.status}</span>
                              <button
                                onClick={() => cancelarPedido(ped.id)}
                                className="text-[11px] bg-red-100 hover:bg-red-200 text-red-700 px-2 py-0.5 rounded font-bold"
                              >
                                ✕ Cancelar
                              </button>
                            </div>
                          </div>
                          <ul className="space-y-1 text-gray-600">
                            {ped.itens_pedido?.map((ip: any) => (
                              <li key={ip.id} className="flex justify-between">
                                <span>
                                  {ip.quantidade}x {ip.itens_cardapio?.nome}
                                </span>
                                <span>R$ {(ip.quantidade * Number(ip.preco_unitario)).toFixed(2)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {pedidosDaMesa.length > 0 && (
                  <div className="border-t pt-4 mt-4 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal:</span>
                      <span className="font-semibold">R$ {subtotal.toFixed(2)}</span>
                    </div>

                    <label className="flex items-center justify-between text-sm cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={taxaServico}
                          onChange={(e) => setTaxaServico(e.target.checked)}
                          className="rounded"
                        />
                        Taxa de serviço (10%)
                      </span>
                      <span>R$ {valorTaxa.toFixed(2)}</span>
                    </label>

                    <div className="flex justify-between text-xl font-bold text-green-700 border-t pt-2">
                      <span>Total Geral:</span>
                      <span>R$ {totalFinal.toFixed(2)}</span>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl space-y-2">
                      <div className="flex justify-between items-center text-sm">
                        <span className="font-bold text-blue-900">👥 Dividir conta por:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDividirPor(Math.max(1, dividirPor - 1))}
                            className="w-7 h-7 rounded-lg bg-white border font-bold text-blue-800"
                          >
                            -
                          </button>
                          <span className="font-bold w-6 text-center">{dividirPor}</span>
                          <button
                            type="button"
                            onClick={() => setDividirPor(dividirPor + 1)}
                            className="w-7 h-7 rounded-lg bg-white border font-bold text-blue-800"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      {dividirPor > 1 && (
                        <div className="flex justify-between text-sm font-bold text-blue-800 border-t border-blue-200 pt-1.5">
                          <span>Valor por pessoa:</span>
                          <span>R$ {valorPorPessoa.toFixed(2)}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-600 uppercase block mb-1.5">
                        💳 Forma de Pagamento
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {["Pix", "Cartão de Crédito", "Cartão de Débito", "Dinheiro"].map((forma) => (
                          <button
                            key={forma}
                            type="button"
                            onClick={() => setFormaPagamento(forma)}
                            className={`py-2 px-3 rounded-lg text-xs font-bold border transition ${
                              formaPagamento === forma
                                ? "bg-green-700 text-white border-green-700"
                                : "bg-gray-50 text-gray-700 hover:bg-gray-100"
                            }`}
                          >
                            {forma}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={fecharConta}
                      disabled={fechando}
                      className="w-full bg-green-600 hover:bg-green-700 text-white py-3.5 rounded-xl font-bold shadow transition"
                    >
                      {fechando ? "Finalizando..." : `✅ Fechar Conta (${formaPagamento})`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
          </div>
      </div>
    </ProtegerRota>
  );
}